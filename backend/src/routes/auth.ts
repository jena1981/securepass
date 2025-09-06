import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthService } from '../utils/auth';
import { loginRateLimit, passwordChangeRateLimit, validateInput } from '../middleware/security';
import { auditLog } from '../middleware/audit';
import { body, validationResult } from 'express-validator';

const router = express.Router();
const prisma = new PrismaClient();

router.post('/login', 
  loginRateLimit,
  validateInput,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 1 })
  ],
  auditLog('LOGIN_ATTEMPT', 'auth'),
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid input',
          errors: errors.array()
        });
      }

      const { email, password } = req.body;

      const user = await prisma.user.findUnique({
        where: { email }
      });

      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials'
        });
      }

      const isPasswordValid = await AuthService.comparePassword(password, user.password);
      
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials'
        });
      }

      const token = AuthService.generateToken(user);
      
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() }
      });

      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.post('/change-password',
  passwordChangeRateLimit,
  validateInput,
  [
    body('currentPassword').isLength({ min: 1 }),
    body('newPassword').isLength({ min: 8 }).custom((value) => {
      const validation = AuthService.validatePasswordStrength(value);
      if (!validation.isValid) {
        throw new Error(validation.errors.join('. '));
      }
      return true;
    })
  ],
  auditLog('PASSWORD_CHANGE', 'auth'),
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid input',
          errors: errors.array()
        });
      }

      const { currentPassword, newPassword } = req.body;
      const authHeader = req.header('Authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const token = authHeader.substring(7);
      const decoded = AuthService.verifyToken(token);
      
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId }
      });

      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'User not found'
        });
      }

      const isCurrentPasswordValid = await AuthService.comparePassword(currentPassword, user.password);
      
      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }

      const hashedNewPassword = await AuthService.hashPassword(newPassword);
      
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedNewPassword }
      });

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      console.error('Password change error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.get('/me',
  async (req: Request, res: Response) => {
    try {
      const authHeader = req.header('Authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ 
          success: false, 
          message: 'Access denied. No valid token provided.' 
        });
      }

      const token = authHeader.substring(7);
      const decoded = AuthService.verifyToken(token);
      
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { 
          id: true, 
          email: true, 
          username: true, 
          role: true, 
          isActive: true,
          lastLoginAt: true
        }
      });

      if (!user || !user.isActive) {
        return res.status(401).json({ 
          success: false, 
          message: 'Access denied. User not found or inactive.' 
        });
      }

      res.json({
        success: true,
        user
      });
    } catch (error) {
      console.error('Get user error:', error);
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid token.' 
      });
    }
  }
);

export default router;