import express, { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';
import { validateInput } from '../middleware/security';
import { auditLog } from '../middleware/audit';
import { body, validationResult } from 'express-validator';

const router = express.Router();
const prisma = new PrismaClient();

// Get all groups (Admin only)
router.get('/', 
  authenticate, 
  requireAdmin,
  auditLog('LIST_GROUPS', 'groups'),
  async (req: AuthRequest, res: Response) => {
    try {
      const groups = await prisma.group.findMany({
        include: {
          owner: {
            select: { id: true, username: true, email: true }
          },
          members: {
            include: {
              user: {
                select: { id: true, username: true, email: true }
              }
            },
            where: { isActive: true }
          },
          _count: {
            select: { 
              members: { where: { isActive: true } },
              sharedCredentials: true 
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        groups
      });
    } catch (error) {
      console.error('Get groups error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Get groups where user is member or owner
router.get('/my', 
  authenticate,
  auditLog('LIST_MY_GROUPS', 'groups'),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      
      // Groups where user is owner
      const ownedGroups = await prisma.group.findMany({
        where: { ownerId: userId, isActive: true },
        include: {
          _count: {
            select: { 
              members: { where: { isActive: true } },
              sharedCredentials: true 
            }
          }
        }
      });

      // Groups where user is member
      const memberGroups = await prisma.group.findMany({
        where: {
          members: {
            some: {
              userId: userId,
              isActive: true
            }
          },
          isActive: true
        },
        include: {
          owner: {
            select: { id: true, username: true, email: true }
          },
          _count: {
            select: { 
              members: { where: { isActive: true } },
              sharedCredentials: true 
            }
          }
        }
      });

      res.json({
        success: true,
        ownedGroups,
        memberGroups
      });
    } catch (error) {
      console.error('Get my groups error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Create a new group
router.post('/',
  authenticate,
  validateInput,
  [
    body('name').isLength({ min: 1, max: 100 }).trim(),
    body('description').optional().isLength({ max: 500 }).trim()
  ],
  auditLog('CREATE_GROUP', 'groups'),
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

      const { name, description } = req.body;

      // Check if group name already exists
      const existingGroup = await prisma.group.findUnique({
        where: { name }
      });

      if (existingGroup) {
        return res.status(400).json({
          success: false,
          message: 'Group name already exists'
        });
      }

      const group = await prisma.group.create({
        data: {
          name,
          description,
          ownerId: req.user!.id
        },
        include: {
          owner: {
            select: { id: true, username: true, email: true }
          },
          _count: {
            select: { members: true, sharedCredentials: true }
          }
        }
      });

      res.status(201).json({
        success: true,
        message: 'Group created successfully',
        group
      });
    } catch (error) {
      console.error('Create group error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Update group
router.put('/:id',
  authenticate,
  validateInput,
  [
    body('name').optional().isLength({ min: 1, max: 100 }).trim(),
    body('description').optional().isLength({ max: 500 }).trim(),
    body('isActive').optional().isBoolean()
  ],
  auditLog('UPDATE_GROUP', 'groups'),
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

      // Check if user is owner or admin
      const group = await prisma.group.findUnique({
        where: { id }
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      if (group.ownerId !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'You can only modify groups you own'
        });
      }

      // Check if new name conflicts
      if (updateData.name && updateData.name !== group.name) {
        const existingGroup = await prisma.group.findUnique({
          where: { name: updateData.name }
        });

        if (existingGroup) {
          return res.status(400).json({
            success: false,
            message: 'Group name already exists'
          });
        }
      }

      const updatedGroup = await prisma.group.update({
        where: { id },
        data: updateData,
        include: {
          owner: {
            select: { id: true, username: true, email: true }
          },
          _count: {
            select: { members: true, sharedCredentials: true }
          }
        }
      });

      res.json({
        success: true,
        message: 'Group updated successfully',
        group: updatedGroup
      });
    } catch (error) {
      console.error('Update group error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Delete group
router.delete('/:id',
  authenticate,
  auditLog('DELETE_GROUP', 'groups'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;

      // Check if user is owner or admin
      const group = await prisma.group.findUnique({
        where: { id }
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      if (group.ownerId !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'You can only delete groups you own'
        });
      }

      await prisma.group.delete({
        where: { id }
      });

      res.json({
        success: true,
        message: 'Group deleted successfully'
      });
    } catch (error) {
      console.error('Delete group error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Add user to group
router.post('/:id/members',
  authenticate,
  validateInput,
  [
    body('userId').isString().isLength({ min: 1 })
  ],
  auditLog('ADD_GROUP_MEMBER', 'groups'),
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
      const { userId } = req.body;

      // Check if user is owner or admin
      const group = await prisma.group.findUnique({
        where: { id }
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      if (group.ownerId !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'You can only manage groups you own'
        });
      }

      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check if user is already a member
      const existingMembership = await prisma.groupMember.findUnique({
        where: {
          userId_groupId: {
            userId,
            groupId: id
          }
        }
      });

      if (existingMembership) {
        if (existingMembership.isActive) {
          return res.status(400).json({
            success: false,
            message: 'User is already a member of this group'
          });
        } else {
          // Reactivate existing membership
          await prisma.groupMember.update({
            where: { id: existingMembership.id },
            data: { isActive: true }
          });
        }
      } else {
        // Create new membership
        await prisma.groupMember.create({
          data: {
            userId,
            groupId: id
          }
        });
      }

      res.json({
        success: true,
        message: 'User added to group successfully'
      });
    } catch (error) {
      console.error('Add group member error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Remove user from group
router.delete('/:id/members/:userId',
  authenticate,
  auditLog('REMOVE_GROUP_MEMBER', 'groups'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id, userId } = req.params;

      // Check if user is owner or admin
      const group = await prisma.group.findUnique({
        where: { id }
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      if (group.ownerId !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'You can only manage groups you own'
        });
      }

      const membership = await prisma.groupMember.findUnique({
        where: {
          userId_groupId: {
            userId,
            groupId: id
          }
        }
      });

      if (!membership) {
        return res.status(404).json({
          success: false,
          message: 'User is not a member of this group'
        });
      }

      await prisma.groupMember.update({
        where: { id: membership.id },
        data: { isActive: false }
      });

      res.json({
        success: true,
        message: 'User removed from group successfully'
      });
    } catch (error) {
      console.error('Remove group member error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Get group members
router.get('/:id/members',
  authenticate,
  auditLog('LIST_GROUP_MEMBERS', 'groups'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;

      // Check if user is member, owner or admin
      const group = await prisma.group.findUnique({
        where: { id }
      });

      if (!group) {
        return res.status(404).json({
          success: false,
          message: 'Group not found'
        });
      }

      const isOwner = group.ownerId === req.user!.id;
      const isAdmin = req.user!.role === 'ADMIN';
      
      if (!isOwner && !isAdmin) {
        // Check if user is a member
        const membership = await prisma.groupMember.findFirst({
          where: {
            userId: req.user!.id,
            groupId: id,
            isActive: true
          }
        });

        if (!membership) {
          return res.status(403).json({
            success: false,
            message: 'You can only view groups you are a member of'
          });
        }
      }

      const members = await prisma.groupMember.findMany({
        where: {
          groupId: id,
          isActive: true
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              role: true,
              lastLoginAt: true
            }
          }
        },
        orderBy: { joinedAt: 'asc' }
      });

      res.json({
        success: true,
        members
      });
    } catch (error) {
      console.error('Get group members error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

export default router;