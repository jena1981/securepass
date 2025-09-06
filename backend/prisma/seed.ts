import { PrismaClient, UserRole } from '@prisma/client';
import { AuthService } from '../src/utils/auth';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@company.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'SecureAdminPass123!';

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail }
  });

  if (existingAdmin) {
    console.log('ℹ️  Admin user already exists, skipping creation');
    return;
  }

  const hashedPassword = await AuthService.hashPassword(adminPassword);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      username: 'admin',
      password: hashedPassword,
      role: UserRole.ADMIN,
      isActive: true
    }
  });

  console.log('✅ Admin user created successfully:', {
    id: admin.id,
    email: admin.email,
    username: admin.username,
    role: admin.role
  });

  console.log('\n🔐 Login credentials:');
  console.log(`Email: ${adminEmail}`);
  console.log(`Password: ${adminPassword}`);
  console.log('\n⚠️  Please change the admin password after first login!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });