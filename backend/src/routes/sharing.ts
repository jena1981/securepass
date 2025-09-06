import express, { Request, Response } from 'express';
import { PrismaClient, SharePermission, ShareType } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validateInput } from '../middleware/security';
import { auditLog } from '../middleware/audit';
import { body, validationResult } from 'express-validator';

const router = express.Router();
const prisma = new PrismaClient();

// Share credential with user or group
router.post('/credentials/:credentialId/share',
  authenticate,
  validateInput,
  [
    body('shareType').isIn(['USER', 'GROUP']),
    body('targetId').isString().isLength({ min: 1 }),
    body('permission').optional().isIn(['VIEWER', 'EDITOR'])
  ],
  auditLog('SHARE_CREDENTIAL', 'sharing'),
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

      const { credentialId } = req.params;
      const { shareType, targetId, permission = 'VIEWER' } = req.body;

      // Check if credential exists and user owns it
      const credential = await prisma.credential.findFirst({
        where: {
          id: credentialId,
          userId: req.user!.id
        }
      });

      if (!credential) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found or you do not have permission to share it'
        });
      }

      // Validate target exists
      if (shareType === 'USER') {
        const targetUser = await prisma.user.findUnique({
          where: { id: targetId }
        });

        if (!targetUser) {
          return res.status(404).json({
            success: false,
            message: 'Target user not found'
          });
        }

        // Check if already shared
        const existingShare = await prisma.credentialShare.findUnique({
          where: {
            credentialId_userId: {
              credentialId,
              userId: targetId
            }
          }
        });

        if (existingShare) {
          return res.status(400).json({
            success: false,
            message: 'Credential already shared with this user'
          });
        }

      } else if (shareType === 'GROUP') {
        const targetGroup = await prisma.group.findUnique({
          where: { id: targetId }
        });

        if (!targetGroup) {
          return res.status(404).json({
            success: false,
            message: 'Target group not found'
          });
        }

        // Check if already shared
        const existingShare = await prisma.credentialShare.findUnique({
          where: {
            credentialId_groupId: {
              credentialId,
              groupId: targetId
            }
          }
        });

        if (existingShare) {
          return res.status(400).json({
            success: false,
            message: 'Credential already shared with this group'
          });
        }
      }

      // Create share
      const share = await prisma.credentialShare.create({
        data: {
          credentialId,
          shareType: shareType as ShareType,
          permission: permission as SharePermission,
          userId: shareType === 'USER' ? targetId : null,
          groupId: shareType === 'GROUP' ? targetId : null
        },
        include: {
          user: shareType === 'USER' ? {
            select: { id: true, username: true, email: true }
          } : undefined,
          group: shareType === 'GROUP' ? {
            select: { id: true, name: true, description: true }
          } : undefined
        }
      });

      res.status(201).json({
        success: true,
        message: 'Credential shared successfully',
        share
      });
    } catch (error) {
      console.error('Share credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Get all shared credentials (received by user)
router.get('/received',
  authenticate,
  auditLog('LIST_SHARED_CREDENTIALS', 'sharing'),
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.user!.id;

      // Get credentials shared directly with user
      const userShares = await prisma.credentialShare.findMany({
        where: {
          shareType: 'USER',
          userId: userId
        },
        include: {
          credential: {
            include: {
              user: {
                select: { id: true, username: true, email: true }
              }
            }
          }
        }
      });

      // Get credentials shared with groups user is member of or owner of
      const groupShares = await prisma.credentialShare.findMany({
        where: {
          shareType: 'GROUP',
          group: {
            OR: [
              {
                // User is a member of the group
                members: {
                  some: {
                    userId: userId,
                    isActive: true
                  }
                }
              },
              {
                // User is the owner of the group
                ownerId: userId
              }
            ]
          }
        },
        include: {
          credential: {
            include: {
              user: {
                select: { id: true, username: true, email: true }
              }
            }
          },
          group: {
            select: { id: true, name: true, description: true }
          }
        }
      });

      res.json({
        success: true,
        userShares,
        groupShares
      });
    } catch (error) {
      console.error('Get shared credentials error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Get shares for a specific credential (owner only)
router.get('/credentials/:credentialId/shares',
  authenticate,
  auditLog('LIST_CREDENTIAL_SHARES', 'sharing'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { credentialId } = req.params;

      // Check if user owns the credential
      const credential = await prisma.credential.findFirst({
        where: {
          id: credentialId,
          userId: req.user!.id
        }
      });

      if (!credential) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found or you do not have permission'
        });
      }

      const shares = await prisma.credentialShare.findMany({
        where: { credentialId },
        include: {
          user: {
            select: { id: true, username: true, email: true }
          },
          group: {
            select: { id: true, name: true, description: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json({
        success: true,
        shares
      });
    } catch (error) {
      console.error('Get credential shares error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Update share permission
router.put('/shares/:shareId',
  authenticate,
  validateInput,
  [
    body('permission').isIn(['VIEWER', 'EDITOR'])
  ],
  auditLog('UPDATE_SHARE_PERMISSION', 'sharing'),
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

      const { shareId } = req.params;
      const { permission } = req.body;

      // Check if share exists and user owns the credential
      const share = await prisma.credentialShare.findUnique({
        where: { id: shareId },
        include: {
          credential: true
        }
      });

      if (!share) {
        return res.status(404).json({
          success: false,
          message: 'Share not found'
        });
      }

      if (share.credential.userId !== req.user!.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only modify shares for credentials you own'
        });
      }

      const updatedShare = await prisma.credentialShare.update({
        where: { id: shareId },
        data: { permission: permission as SharePermission },
        include: {
          user: {
            select: { id: true, username: true, email: true }
          },
          group: {
            select: { id: true, name: true, description: true }
          }
        }
      });

      res.json({
        success: true,
        message: 'Share permission updated successfully',
        share: updatedShare
      });
    } catch (error) {
      console.error('Update share permission error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Revoke share
router.delete('/shares/:shareId',
  authenticate,
  auditLog('REVOKE_SHARE', 'sharing'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { shareId } = req.params;

      // Check if share exists and user owns the credential
      const share = await prisma.credentialShare.findUnique({
        where: { id: shareId },
        include: {
          credential: true
        }
      });

      if (!share) {
        return res.status(404).json({
          success: false,
          message: 'Share not found'
        });
      }

      if (share.credential.userId !== req.user!.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only revoke shares for credentials you own'
        });
      }

      await prisma.credentialShare.delete({
        where: { id: shareId }
      });

      res.json({
        success: true,
        message: 'Share revoked successfully'
      });
    } catch (error) {
      console.error('Revoke share error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

// Get credential with access check (for shared credentials)
router.get('/credentials/:credentialId/access',
  authenticate,
  auditLog('ACCESS_SHARED_CREDENTIAL', 'sharing'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { credentialId } = req.params;
      const userId = req.user!.id;

      // Check if user owns the credential
      let credential = await prisma.credential.findFirst({
        where: {
          id: credentialId,
          userId: userId
        },
        include: {
          user: {
            select: { id: true, username: true, email: true }
          }
        }
      });

      let permission = 'OWNER';
      let shareSource = null;

      if (!credential) {
        // Check if credential is shared with user directly
        const userShare = await prisma.credentialShare.findFirst({
          where: {
            credentialId,
            shareType: 'USER',
            userId: userId
          },
          include: {
            credential: {
              include: {
                user: {
                  select: { id: true, username: true, email: true }
                }
              }
            }
          }
        });

        if (userShare) {
          credential = userShare.credential;
          permission = userShare.permission;
          shareSource = { type: 'USER', name: 'Direct share' };
        } else {
          // Check if credential is shared with groups user is member of
          const groupShare = await prisma.credentialShare.findFirst({
            where: {
              credentialId,
              shareType: 'GROUP',
              group: {
                members: {
                  some: {
                    userId: userId,
                    isActive: true
                  }
                }
              }
            },
            include: {
              credential: {
                include: {
                  user: {
                    select: { id: true, username: true, email: true }
                  }
                }
              },
              group: {
                select: { id: true, name: true }
              }
            }
          });

          if (groupShare) {
            credential = groupShare.credential;
            permission = groupShare.permission;
            shareSource = { 
              type: 'GROUP', 
              name: groupShare.group?.name || 'Unknown group'
            };
          }
        }
      }

      if (!credential) {
        return res.status(404).json({
          success: false,
          message: 'Credential not found or access denied'
        });
      }

      // Update last used timestamp
      await prisma.credential.update({
        where: { id: credentialId },
        data: { lastUsed: new Date() }
      });

      res.json({
        success: true,
        credential,
        permission,
        shareSource
      });
    } catch (error) {
      console.error('Access shared credential error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
);

export default router;