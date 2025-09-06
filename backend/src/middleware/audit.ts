import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from './auth';

const prisma = new PrismaClient();

export const auditLog = (action: string, resource: string) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      const statusCode = res.statusCode;
      
      if (req.user && statusCode >= 200 && statusCode < 300) {
        prisma.auditLog.create({
          data: {
            userId: req.user.id,
            action,
            resource,
            details: {
              method: req.method,
              url: req.originalUrl,
              params: req.params,
              statusCode
            },
            ipAddress: req.ip || req.connection.remoteAddress,
            userAgent: req.get('User-Agent')
          }
        }).catch(error => {
          console.error('Audit log error:', error);
        });
      }
      
      return originalSend.call(this, data);
    };
    
    next();
  };
};