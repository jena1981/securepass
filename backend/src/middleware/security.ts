import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';

export const createRateLimit = (windowMs: number, max: number, message?: string) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message: message || 'Too many requests, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      res.status(429).json({
        success: false,
        message: message || 'Too many requests, please try again later.'
      });
    }
  });
};

export const loginRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  5, // limit each IP to 5 requests per windowMs
  'Too many login attempts, please try again in 15 minutes.'
);

export const generalRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  100 // limit each IP to 100 requests per windowMs
);

export const passwordChangeRateLimit = createRateLimit(
  60 * 60 * 1000, // 1 hour
  3, // limit each IP to 3 password changes per hour
  'Too many password change attempts, please try again in 1 hour.'
);

export const validateInput = (req: Request, res: Response, next: NextFunction) => {
  const bodyStr = JSON.stringify(req.body);
  const paramsStr = JSON.stringify(req.params);
  const queryStr = JSON.stringify(req.query);
  
  const suspiciousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /\b(eval|exec|system|shell_exec)\s*\(/gi
  ];
  
  const testString = bodyStr + paramsStr + queryStr;
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(testString)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid input detected.'
      });
    }
  }
  
  next();
};