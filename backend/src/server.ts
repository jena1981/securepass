import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { EncryptionService } from './utils/encryption';
import { generalRateLimit, validateInput } from './middleware/security';

import authRoutes from './routes/auth';
import usersRoutes from './routes/users';
import credentialsRoutes from './routes/credentials';
import groupsRoutes from './routes/groups';
import sharingRoutes from './routes/sharing';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(generalRateLimit);
app.use(validateInput);

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/credentials', credentialsRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/sharing', sharingRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const encryptionValid = EncryptionService.validateEncryption();
    
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
      encryption: encryptionValid ? 'working' : 'error'
    });
  } catch (error) {
    console.error('Health check error:', error);
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed'
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    message: 'Internal server error'
  });
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`🚀 Password Manager API running on port ${PORT}`);
  console.log(`📚 Health check available at http://localhost:${PORT}/api/health`);
  
  if (!EncryptionService.validateEncryption()) {
    console.error('❌ Encryption validation failed! Check your ENCRYPTION_KEY');
  } else {
    console.log('✅ Encryption system validated');
  }
});