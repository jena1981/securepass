# 🔐 SecurePass - Enterprise Password Manager

A modern, secure, and professional password manager designed specifically for System Administrators and IT teams. Built with enterprise-grade security features including AES-256 encryption, multi-user support, and comprehensive audit logging.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node.js](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen)
![TypeScript](https://img.shields.io/badge/typescript-5.x-blue)
![PostgreSQL](https://img.shields.io/badge/postgresql-14%2B-blue)

## ✨ Features

### 🔒 **Enterprise Security**
- **AES-256 encryption** for stored credentials
- **bcrypt password hashing** with salt rounds 12
- **JWT authentication** with configurable expiration
- **Rate limiting** to prevent brute force attacks
- **Input validation** against XSS and injection attacks
- **Security headers** with Helmet.js
- **Audit logging** for all operations

### 👥 **Multi-User System**
- **Role-based access control** (Admin/User)
- **Admin user management** (create, modify, disable users)
- **Individual credential isolation** per user
- **Secure password generation** with customizable policies

### 🏢 **Built for SysAdmins**
- **13+ predefined account types**: vCenter, Active Directory, MySQL, PostgreSQL, Windows Server, Linux Server, Network Devices, etc.
- **Organized credential management** with tags and search
- **One-click password copying** to clipboard
- **URL integration** for quick access to services
- **Bulk operations** for efficient management

### 🖥️ **Modern Interface**
- **Responsive design** works on desktop, tablet, and mobile
- **Professional UI** with Tailwind CSS
- **Intuitive navigation** with role-based menus
- **Real-time notifications** for user feedback
- **Dark/light mode support** (coming soon)

## 🏗️ Technology Stack

### Backend
- **Node.js** + **Express.js** + **TypeScript**
- **PostgreSQL** database with **Prisma ORM**
- **JWT** authentication
- **bcrypt** for password hashing
- **crypto-js** for AES-256 encryption

### Frontend
- **React** + **TypeScript**
- **Tailwind CSS** for styling
- **React Router** for navigation
- **Axios** for API communication
- **React Hook Form** for form management

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/securepass.git
cd securepass
```

2. **Install dependencies**
```bash
npm run setup
```

3. **Setup PostgreSQL database**
```bash
# Create database
createdb password_manager

# Copy environment configuration
cp backend/.env.example backend/.env
```

4. **Configure environment variables**
Edit `backend/.env`:
```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/password_manager"

# JWT Secret (generate a secure random string)
JWT_SECRET="your-super-secure-jwt-secret-key-here"

# Encryption Key (32 characters)
ENCRYPTION_KEY="your-32-char-encryption-key-here"

# Admin Setup
ADMIN_EMAIL=admin@company.com
ADMIN_PASSWORD=SecureAdminPass123!
```

5. **Initialize database**
```bash
npm run db:migrate
npm run db:seed
```

6. **Start the application**
```bash
npm run dev
```

The application will be available at:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001

### Default Credentials

- **Email**: `admin@company.com`
- **Password**: `SecureAdminPass123!`

> ⚠️ **IMPORTANT**: Change the admin password immediately after first login!

## 📁 Project Structure

```
securepass/
├── backend/                 # Node.js API Server
│   ├── src/
│   │   ├── routes/         # API endpoints
│   │   ├── middleware/     # Security middleware
│   │   ├── utils/          # Encryption & auth utilities
│   │   └── server.ts       # Main server file
│   ├── prisma/             # Database schema & migrations
│   └── package.json
├── frontend/               # React Application
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Application pages
│   │   ├── contexts/       # React contexts (Auth)
│   │   └── App.tsx
│   └── package.json
└── package.json           # Main package file
```

## 🛡️ Security Features

### Encryption & Authentication
- **Passwords**: bcrypt hash with 12 salt rounds
- **Stored credentials**: AES-256 encryption
- **JWT tokens**: Signed with secure secret, configurable expiration
- **Password policies**: Enforced strength requirements

### Security Middleware
- **Rate limiting**: Configurable limits for login attempts
- **Input validation**: Comprehensive sanitization
- **CORS protection**: Properly configured origins
- **Security headers**: Content Security Policy, HSTS, etc.
- **Audit logging**: All operations tracked with IP and user agent

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `JWT_SECRET` | JWT signing secret | Required |
| `ENCRYPTION_KEY` | AES-256 encryption key (32 chars) | Required |
| `PORT` | Server port | 3001 |
| `NODE_ENV` | Environment | development |
| `ADMIN_EMAIL` | Default admin email | admin@company.com |
| `ADMIN_PASSWORD` | Default admin password | SecureAdminPass123! |

### Supported Credential Types

- **vCenter**: VMware vCenter Server
- **Active Directory**: Microsoft Active Directory
- **Database MySQL**: MySQL Server
- **Database PostgreSQL**: PostgreSQL Server
- **Database MS SQL**: Microsoft SQL Server
- **Windows Server**: Windows Server systems
- **Linux Server**: Linux/Unix servers
- **Network Device**: Routers, switches, firewalls
- **Web Application**: Web applications
- **Email Server**: Mail servers
- **Backup System**: Backup solutions
- **Monitoring Tool**: Monitoring systems
- **Custom**: Custom credential types

## 📚 API Documentation

### Authentication
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user info
- `POST /api/auth/change-password` - Change password

### Users (Admin Only)
- `GET /api/users` - List all users
- `POST /api/users` - Create new user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Credentials
- `GET /api/credentials` - Get user's credentials
- `POST /api/credentials` - Create credential
- `GET /api/credentials/:id` - Get credential details
- `PUT /api/credentials/:id` - Update credential
- `DELETE /api/credentials/:id` - Delete credential
- `GET /api/credentials/types/list` - Get available types

### System
- `GET /api/health` - Health check endpoint

## 🚦 Development

### Available Scripts

```bash
# Development
npm run dev              # Start both frontend and backend
npm run server:dev       # Start backend only
npm run client:dev       # Start frontend only

# Build
npm run build           # Build both applications
npm run server:build    # Build backend
npm run client:build    # Build frontend

# Database
npm run db:migrate      # Run migrations
npm run db:seed         # Seed initial data
npm run db:generate     # Generate Prisma client

# Production
npm start               # Start production server
```

### Development Setup

1. Install dependencies: `npm run setup`
2. Configure environment variables
3. Start development servers: `npm run dev`
4. Frontend: http://localhost:5173
5. Backend: http://localhost:3001

## 🚀 Production Deployment

### Environment Setup

1. **Set production environment variables**
```env
NODE_ENV=production
DATABASE_URL="postgresql://user:pass@host:5432/db"
JWT_SECRET="secure-production-secret"
ENCRYPTION_KEY="secure-32-char-encryption-key"
FRONTEND_URL="https://yourdomain.com"
```

2. **Build the application**
```bash
npm run build
```

3. **Start production server**
```bash
npm start
```

### Security Recommendations

- Use HTTPS in production
- Configure proper firewall rules
- Regular database backups
- Key rotation policies
- Monitor audit logs
- Keep dependencies updated

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔍 Troubleshooting

### Common Issues

**Database Connection Error**
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Verify connection string
DATABASE_URL="postgresql://username:password@localhost:5432/password_manager"
```

**Encryption Errors**
```bash
# Ensure ENCRYPTION_KEY is exactly 32 characters
ENCRYPTION_KEY="abcdef1234567890abcdef1234567890"
```

**CORS Issues**
```bash
# Verify FRONTEND_URL matches your domain
FRONTEND_URL="http://localhost:5173"
```

## 📞 Support

- 📧 Email: valerio.franconi0@gmail.com
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/securepass/issues)
- 📖 Wiki: [GitHub Wiki](https://github.com/yourusername/securepass/wiki)

## 🙏 Acknowledgments

- Built with ❤️ for System Administrators
- Inspired by enterprise security requirements
- Thanks to the open-source community

---

**SecurePass** - Professional Password Management for IT Teams
