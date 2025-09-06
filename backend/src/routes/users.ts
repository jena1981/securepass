import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthService } from '../utils/auth';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';
import { validateInput } from '../middleware/security';
import { auditLog } from '../middleware/audit';
import { body, validationResult } from 'express-validator';

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', 
  authenticate, 
  requireAdmin,
  auditLog('LIST_USERS', 'users'),
  async (req: AuthRequest, res: Response) => {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true,
          createdBy: true,
          _count: {
            select: { credentials: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        users
      });
    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.post('/',
  authenticate,
  requireAdmin,
  validateInput,
  [
    body('email').isEmail().normalizeEmail(),
    body('username').isLength({ min: 3, max: 50 }).matches(/^[a-zA-Z0-9_-]+$/),
    body('password').isLength({ min: 8 }).custom((value) => {
      const validation = AuthService.validatePasswordStrength(value);
      if (!validation.isValid) {
        throw new Error(validation.errors.join('. '));
      }
      return true;
    }),
    body('role').optional().isIn(['USER', 'ADMIN'])
  ],
  auditLog('CREATE_USER', 'users'),
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid input',
          errors: errors.array()
        });
      }

      const { email, username, password, role = 'USER' } = req.body;

      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email },
            { username }
          ]
        }
      });

      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'User with this email or username already exists'
        });
      }

      const hashedPassword = await AuthService.hashPassword(password);

      const user = await prisma.user.create({
        data: {
          email,
          username,
          password: hashedPassword,
          role,
          createdBy: req.user!.id
        },
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          isActive: true,
          createdAt: true
        }
      });

      res.status(201).json({
        success: true,
        message: 'User created successfully',
        user
      });
    } catch (error: any) {
      console.error('Create user error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.put('/:id',
  authenticate,
  requireAdmin,
  validateInput,
  [
    body('email').optional().isEmail().normalizeEmail(),
    body('username').optional().isLength({ min: 3, max: 50 }).matches(/^[a-zA-Z0-9_-]+$/),
    body('role').optional().isIn(['USER', 'ADMIN']),
    body('isActive').optional().isBoolean()
  ],
  auditLog('UPDATE_USER', 'users'),
  async (req: AuthRequest, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid input',
          errors: errors.array()
        });
      }

      const { id } = req.params;
      const updateData = req.body;

      if (updateData.email || updateData.username) {
        const existingUser = await prisma.user.findFirst({
          where: {
            AND: [
              { id: { not: id } },
              {
                OR: [
                  { email: updateData.email },
                  { username: updateData.username }
                ]
              }
            ]
          }
        });

        if (existingUser) {
          return res.status(400).json({
            success: false,
            message: 'User with this email or username already exists'
          });
        }
      }

      const user = await prisma.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          isActive: true,
          createdAt: true,
          lastLoginAt: true
        }
      });

      res.json({
        success: true,
        message: 'User updated successfully',
        user
      });
    } catch (error) {
      console.error('Update user error:', error);
      if ((error as any)?.code === 'P2025') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.delete('/:id',
  authenticate,
  requireAdmin,
  auditLog('DELETE_USER', 'users'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;

      if (id === req.user!.id) {
        return res.status(400).json({
          success: false,
          message: 'You cannot delete your own account'
        });
      }

      await prisma.user.delete({
        where: { id }
      });

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      console.error('Delete user error:', error);
      if ((error as any)?.code === 'P2025') {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

export default router;