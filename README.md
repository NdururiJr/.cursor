# POS and Logistics Management System

A comprehensive Point of Sale (POS) and Logistics Management system with M-Pesa integration for Kenya, built with modern web technologies.

## 🚀 Features

### Core Functionality
- **POS Interface**: Modern React-based POS system for cashiers
- **M-Pesa Integration**: Full support for STK Push, C2B, and B2C payments
- **Real-time Updates**: Socket.io for live order and payment updates
- **Order Management**: Complete order lifecycle from creation to delivery
- **Payment Processing**: Multiple payment methods with M-Pesa integration
- **Logistics**: Driver assignment and delivery tracking
- **Receipt Generation**: Digital receipts with QR codes
- **PWA Support**: Mobile-first Progressive Web App

### Payment Methods
- **Cash Payments**: Instant cash payment processing
- **M-Pesa STK Push**: Lipa na M-Pesa Online integration
- **M-Pesa C2B**: Customer-to-Business payments
- **M-Pesa B2C**: Business-to-Customer refunds and payouts

### User Roles
- **Cashiers**: POS interface for order creation and payment processing
- **Managers**: Dashboard for monitoring and logistics management
- **Drivers**: Mobile PWA for delivery management
- **Admins**: System administration and reconciliation

## 🛠 Tech Stack

### Backend
- **Node.js** with Express and TypeScript
- **Prisma** ORM with PostgreSQL
- **Redis** for caching and job queues
- **BullMQ** for background job processing
- **Socket.io** for real-time communication
- **M-Pesa Daraja API** integration

### Frontend
- **React 18** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **React Query** for data fetching
- **PWA** capabilities with service workers

### Infrastructure
- **Docker** containerization
- **Nginx** reverse proxy
- **PostgreSQL** database
- **Redis** for caching and queues

## 📋 Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- PostgreSQL 15+
- Redis 7+
- M-Pesa Daraja API credentials

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd pos-logistics-system
```

### 2. Environment Setup
```bash
# Copy environment files
cp backend/env.example backend/.env
cp frontend/.env.example frontend/.env

# Edit the environment files with your configuration
```

### 3. Start with Docker Compose
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

### 4. Database Setup
```bash
# Run database migrations
docker-compose exec backend npx prisma migrate deploy

# Seed the database (optional)
docker-compose exec backend npx prisma db seed
```

### 5. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Queue Monitoring**: http://localhost:3001/admin/queues
- **Health Check**: http://localhost:3001/health

## 🔧 Development Setup

### Backend Development
```bash
cd backend
npm install
npm run dev
```

### Frontend Development
```bash
cd frontend
npm install
npm run dev
```

### Database Management
```bash
# Generate Prisma client
npx prisma generate

# Create migration
npx prisma migrate dev --name migration_name

# Reset database
npx prisma migrate reset

# Open Prisma Studio
npx prisma studio
```

## 📱 M-Pesa Integration

### 1. Get Daraja API Credentials
1. Register at [Safaricom Developer Portal](https://developer.safaricom.co.ke/)
2. Create an app and get your credentials
3. Configure your environment variables

### 2. Environment Variables
```env
# M-Pesa Configuration
MPESA_CONSUMER_KEY=your_consumer_key
MPESA_CONSUMER_SECRET=your_consumer_secret
MPESA_SHORTCODE=your_business_shortcode
MPESA_PASSKEY=your_lipa_na_mpesa_passkey
MPESA_CALLBACK_URL=https://your-domain.com/api/payments/mpesa/callback
MPESA_ENVIRONMENT=sandbox  # or production
```

### 3. Webhook Configuration
Configure your webhook URLs in your M-Pesa app settings:
- **STK Push Callback**: `https://your-domain.com/api/payments/mpesa/callback`
- **C2B Callback**: `https://your-domain.com/api/payments/mpesa/c2b-callback`

## 🔄 Payment Flows

### STK Push Flow
1. Customer initiates payment on POS
2. System sends STK Push request to M-Pesa
3. Customer receives prompt on phone
4. Customer enters PIN to authorize payment
5. M-Pesa sends callback with result
6. System updates order and payment status
7. Real-time notification sent to POS

### C2B Flow
1. Customer pays to business shortcode/till number
2. M-Pesa sends C2B callback to system
3. System matches payment to order using account reference
4. Payment is automatically confirmed
5. Order status updated in real-time

## 📊 Monitoring and Logs

### Queue Monitoring
Access Bull Board at `/admin/queues` to monitor:
- Payment processing queues
- Webhook delivery queues
- Reconciliation jobs

### Health Checks
- **Backend**: `GET /health`
- **Database**: Connection status
- **Redis**: Cache and queue status
- **M-Pesa API**: Token validation

## 🚀 Deployment

### Production Deployment
1. **Environment Configuration**
   ```bash
   # Set production environment variables
   NODE_ENV=production
   DATABASE_URL=postgresql://user:pass@host:5432/db
   REDIS_URL=redis://host:6379
   ```

2. **SSL Configuration**
   ```bash
   # Add SSL certificates to nginx/ssl/
   # Update nginx.conf for HTTPS
   ```

3. **Database Migration**
   ```bash
   docker-compose exec backend npx prisma migrate deploy
   ```

### Cloud Deployment Options

#### Render.com
```yaml
# render.yaml
services:
  - type: web
    name: pos-backend
    env: node
    buildCommand: npm install && npm run build
    startCommand: npm start
    envVars:
      - key: DATABASE_URL
        fromDatabase:
          name: pos-db
          property: connectionString
```

#### DigitalOcean App Platform
```yaml
# .do/app.yaml
name: pos-system
services:
- name: backend
  source_dir: backend
  github:
    repo: your-username/pos-system
    branch: main
  run_command: npm start
  environment_slug: node-js
  instance_count: 1
  instance_size_slug: basic-xxs
```

## 🔐 Security Considerations

### API Security
- Rate limiting on all endpoints
- JWT token authentication
- Input validation with Joi
- CORS configuration
- Helmet.js security headers

### M-Pesa Security
- Callback signature verification
- Idempotency checks
- Transaction reconciliation
- Secure webhook handling

### Data Protection
- Environment variable encryption
- Database connection encryption
- Secure file uploads
- Audit logging

## 📈 Performance Optimization

### Backend Optimizations
- Redis caching for frequently accessed data
- Database query optimization
- Connection pooling
- Background job processing

### Frontend Optimizations
- Code splitting and lazy loading
- Image optimization
- Service worker caching
- Bundle size optimization

## 🧪 Testing

### Backend Tests
```bash
cd backend
npm test
npm run test:watch
```

### Frontend Tests
```bash
cd frontend
npm test
npm run test:coverage
```

### Integration Tests
```bash
# Test M-Pesa integration
npm run test:mpesa

# Test payment flows
npm run test:payments
```

## 📚 API Documentation

### Authentication
```bash
# Get JWT token
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "password"
}
```

### Orders
```bash
# Create order
POST /api/orders
{
  "items": [
    {
      "productId": "product-id",
      "quantity": 2,
      "price": 100.00
    }
  ],
  "cashierId": "cashier-id"
}

# Get orders
GET /api/orders?page=1&limit=20&status=PENDING
```

### Payments
```bash
# Initiate payment
POST /api/payments/initiate
{
  "orderId": "order-id",
  "method": "mpesa_stk_push",
  "amount": 200.00,
  "phoneNumber": "254712345678"
}

# Get payment status
GET /api/payments/{paymentId}/status
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review the API examples

## 🔄 Changelog

### v1.0.0
- Initial release
- M-Pesa integration
- POS interface
- Order management
- Payment processing
- Real-time updates
