import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { createBullBoard } from '@bull-board/api';
import { BullAdapter } from '@bull-board/api/bullAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

// Import routes
import paymentRoutes from './routes/payments';
import orderRoutes from './routes/orders';

// Import services
import { MpesaService } from './services/mpesa';
import { PaymentService } from './services/payment';
import { WebhookService } from './services/webhook';
import { SocketService } from './services/socket';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Initialize Prisma
const prisma = new PrismaClient();

// Initialize Redis
const redis = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379');

// Initialize queues
const paymentQueue = new Queue('payment-processing', { connection: redis });
const webhookQueue = new Queue('webhook-processing', { connection: redis });
const reconciliationQueue = new Queue('reconciliation', { connection: redis });

// Initialize services
const mpesaService = new MpesaService({
  consumerKey: process.env.MPESA_CONSUMER_KEY!,
  consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
  shortcode: process.env.MPESA_SHORTCODE!,
  passkey: process.env.MPESA_PASSKEY!,
  callbackUrl: process.env.MPESA_CALLBACK_URL!,
  environment: process.env.MPESA_ENVIRONMENT as 'sandbox' | 'production'
});

const webhookService = new WebhookService();
const socketService = new SocketService(server);

const paymentService = new PaymentService(
  prisma,
  mpesaService,
  webhookService,
  socketService,
  paymentQueue
);

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API routes
app.use('/api/payments', paymentRoutes);
app.use('/api/orders', orderRoutes);

// Bull Board for queue monitoring
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [
    new BullAdapter(paymentQueue),
    new BullAdapter(webhookQueue),
    new BullAdapter(reconciliationQueue)
  ],
  serverAdapter: serverAdapter,
});

app.use('/admin/queues', serverAdapter.getRouter());

// Queue workers
const paymentWorker = new Worker('payment-processing', async (job) => {
  console.log('Processing payment job:', job.data);
  // Payment processing logic here
}, { connection: redis });

const webhookWorker = new Worker('webhook-processing', async (job) => {
  console.log('Processing webhook job:', job.data);
  // Webhook processing logic here
}, { connection: redis });

const reconciliationWorker = new Worker('reconciliation', async (job) => {
  console.log('Processing reconciliation job:', job.data);
  // Reconciliation logic here
}, { connection: redis });

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  await paymentWorker.close();
  await webhookWorker.close();
  await reconciliationWorker.close();
  await redis.quit();
  await prisma.$disconnect();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  
  await paymentWorker.close();
  await webhookWorker.close();
  await reconciliationWorker.close();
  await redis.quit();
  await prisma.$disconnect();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Queue monitoring: http://localhost:${PORT}/admin/queues`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});

export { app, server, prisma, redis, paymentQueue, webhookQueue, reconciliationQueue };
