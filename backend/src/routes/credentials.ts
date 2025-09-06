import express, { Request, Response } from 'express';
import { PrismaClient, CredentialType } from '@prisma/client';
import { EncryptionService } from '../utils/encryption';
import { authenticate, requireOwnershipOrAdmin, AuthRequest } from '../middleware/auth';
import { validateInput } from '../middleware/security';
import { auditLog } from '../middleware/audit';
import { body, validationResult } from 'express-validator';

const router = express.Router();
const prisma = new PrismaClient();

const credentialTypes = Object.values(CredentialType);

router.get('/',
  authenticate,
  auditLog('LIST_CREDENTIALS', 'credentials'),
  async (req: AuthRequest, res: Response) => {
    try {
      const credentials = await prisma.credential.findMany({
        where: { userId: req.user!.id },
        select: {
          id: true,
          title: true,
          type: true,
          username: true,
          url: true,
          notes: true,
          tags: true,
          lastUsed: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' }
      });

      res.json({
        success: true,
        credentials
      });
    } catch (error) {
      console.error('Get credentials error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.get('/:id',
  authenticate,
  auditLog('GET_CREDENTIAL', 'credentials'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      
      const credential = await prisma.credential.findFirst({
        where: { 
          id,
          userId: req.user!.id
        }
      });

      if (!credential) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found'
        });
      }

      await prisma.credential.update({
        where: { id },
        data: { lastUsed: new Date() }
      });

      const decryptedPassword = EncryptionService.decrypt(credential.encryptedPassword);

      res.json({
        success: true,
        credential: {
          ...credential,
          password: decryptedPassword,
          encryptedPassword: undefined
        }
      });
    } catch (error) {
      console.error('Get credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.post('/',
  authenticate,
  validateInput,
  [
    body('title').isLength({ min: 1, max: 100 }).trim(),
    body('type').isIn(credentialTypes),
    body('username').isLength({ min: 1, max: 100 }).trim(),
    body('password').isLength({ min: 1 }),
    body('url').optional().isURL({ require_protocol: true }),
    body('notes').optional().isLength({ max: 1000 }).trim(),
    body('tags').optional().isArray().custom((tags) => {
      if (tags.some((tag: any) => typeof tag !== 'string' || tag.length > 50)) {
        throw new Error('Tags must be strings with max 50 characters');
      }
      return true;
    })
  ],
  auditLog('CREATE_CREDENTIAL', 'credentials'),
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

      const { title, type, username, password, url, notes, tags = [] } = req.body;

      const encryptedPassword = EncryptionService.encrypt(password);

      const credential = await prisma.credential.create({
        data: {
          title,
          type,
          username,
          encryptedPassword,
          url,
          notes,
          tags,
          userId: req.user!.id
        },
        select: {
          id: true,
          title: true,
          type: true,
          username: true,
          url: true,
          notes: true,
          tags: true,
          createdAt: true
        }
      });

      res.status(201).json({
        success: true,
        message: 'Credential created successfully',
        credential
      });
    } catch (error) {
      console.error('Create credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.put('/:id',
  authenticate,
  validateInput,
  [
    body('title').optional().isLength({ min: 1, max: 100 }).trim(),
    body('type').optional().isIn(credentialTypes),
    body('username').optional().isLength({ min: 1, max: 100 }).trim(),
    body('password').optional().isLength({ min: 1 }),
    body('url').optional().isURL({ require_protocol: true }),
    body('notes').optional().isLength({ max: 1000 }).trim(),
    body('tags').optional().isArray().custom((tags) => {
      if (tags.some((tag: any) => typeof tag !== 'string' || tag.length > 50)) {
        throw new Error('Tags must be strings with max 50 characters');
      }
      return true;
    })
  ],
  auditLog('UPDATE_CREDENTIAL', 'credentials'),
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
      const updateData = { ...req.body };

      if (updateData.password) {
        updateData.encryptedPassword = EncryptionService.encrypt(updateData.password);
        delete updateData.password;
      }

      const credential = await prisma.credential.updateMany({
        where: { 
          id,
          userId: req.user!.id
        },
        data: updateData
      });

      if (credential.count === 0) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found'
        });
      }

      const updatedCredential = await prisma.credential.findUnique({
        where: { id },
        select: {
          id: true,
          title: true,
          type: true,
          username: true,
          url: true,
          notes: true,
          tags: true,
          updatedAt: true
        }
      });

      res.json({
        success: true,
        message: 'Credential updated successfully',
        credential: updatedCredential
      });
    } catch (error) {
      console.error('Update credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.delete('/:id',
  authenticate,
  auditLog('DELETE_CREDENTIAL', 'credentials'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;

      const result = await prisma.credential.deleteMany({
        where: { 
          id,
          userId: req.user!.id
        }
      });

      if (result.count === 0) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found'
        });
      }

      res.json({
        success: true,
        message: 'Credential deleted successfully'
      });
    } catch (error) {
      console.error('Delete credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

router.get('/types/list',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const types = credentialTypes.map(type => ({
        value: type,
        label: type.split('_').map(word => 
          word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        ).join(' ')
      }));

      res.json({
        success: true,
        types
      });
    } catch (error) {
      console.error('Get credential types error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

export default router;