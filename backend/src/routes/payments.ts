import { Router, Request, Response } from 'express';
import { PaymentService } from '../services/payment';
import { MpesaService } from '../services/mpesa';
import { PrismaClient } from '@prisma/client';
import { WebhookService } from '../services/webhook';
import { SocketService } from '../services/socket';
import { Queue } from 'bullmq';
import Joi from 'joi';

const router = Router();

// Validation schemas
const initiatePaymentSchema = Joi.object({
  orderId: Joi.string().required(),
  method: Joi.string().valid('cash', 'mpesa_stk_push', 'mpesa_c2b').required(),
  amount: Joi.number().positive().required(),
  phoneNumber: Joi.string().when('method', {
    is: Joi.string().valid('mpesa_stk_push', 'mpesa_c2b'),
    then: Joi.required(),
    otherwise: Joi.optional()
  }),
  reference: Joi.string().optional()
});

const refundSchema = Joi.object({
  paymentId: Joi.string().required(),
  amount: Joi.number().positive().required(),
  reason: Joi.string().required()
});

// Initialize services (these would be injected via dependency injection in a real app)
const prisma = new PrismaClient();
const mpesaService = new MpesaService({
  consumerKey: process.env.MPESA_CONSUMER_KEY!,
  consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
  shortcode: process.env.MPESA_SHORTCODE!,
  passkey: process.env.MPESA_PASSKEY!,
  callbackUrl: process.env.MPESA_CALLBACK_URL!,
  environment: process.env.MPESA_ENVIRONMENT as 'sandbox' | 'production'
});

// Note: These would be properly initialized with actual instances
const webhookService = new WebhookService();
const socketService = {} as SocketService; // Would be injected
const paymentQueue = {} as Queue; // Would be injected

const paymentService = new PaymentService(
  prisma,
  mpesaService,
  webhookService,
  socketService,
  paymentQueue
);

/**
 * POST /api/payments/initiate
 * Initiate payment for an order
 */
router.post('/initiate', async (req: Request, res: Response) => {
  try {
    const { error, value } = initiatePaymentSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(d => d.message)
      });
    }

    const result = await paymentService.initiatePayment(value);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Payment initiation error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Payment initiation failed'
    });
  }
});

/**
 * POST /api/payments/mpesa/callback
 * Handle M-Pesa STK Push callback
 */
router.post('/mpesa/callback', async (req: Request, res: Response) => {
  try {
    console.log('M-Pesa STK Push callback received:', JSON.stringify(req.body, null, 2));
    
    await paymentService.processStkPushCallback(req.body);
    
    res.json({
      success: true,
      message: 'Callback processed successfully'
    });
  } catch (error) {
    console.error('M-Pesa callback processing error:', error);
    res.status(500).json({
      success: false,
      message: 'Callback processing failed'
    });
  }
});

/**
 * POST /api/payments/mpesa/c2b-callback
 * Handle M-Pesa C2B callback
 */
router.post('/mpesa/c2b-callback', async (req: Request, res: Response) => {
  try {
    console.log('M-Pesa C2B callback received:', JSON.stringify(req.body, null, 2));
    
    await paymentService.processC2BCallback(req.body);
    
    res.json({
      success: true,
      message: 'C2B callback processed successfully'
    });
  } catch (error) {
    console.error('M-Pesa C2B callback processing error:', error);
    res.status(500).json({
      success: false,
      message: 'C2B callback processing failed'
    });
  }
});

/**
 * POST /api/payments/refund
 * Process refund for a payment
 */
router.post('/refund', async (req: Request, res: Response) => {
  try {
    const { error, value } = refundSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(d => d.message)
      });
    }

    await paymentService.processRefund(value.paymentId, value.amount, value.reason);
    
    res.json({
      success: true,
      message: 'Refund processed successfully'
    });
  } catch (error) {
    console.error('Refund processing error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Refund processing failed'
    });
  }
});

/**
 * GET /api/payments/:paymentId/status
 * Get payment status
 */
router.get('/:paymentId/status', async (req: Request, res: Response) => {
  try {
    const { paymentId } = req.params;
    
    const status = await paymentService.getPaymentStatus(paymentId);
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Payment status error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to get payment status'
    });
  }
});

/**
 * GET /api/payments/orders/:orderId
 * Get all payments for an order
 */
router.get('/orders/:orderId', async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;
    
    const payments = await prisma.payment.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    console.error('Get order payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get order payments'
    });
  }
});

/**
 * POST /api/payments/mpesa/query
 * Query M-Pesa transaction status
 */
router.post('/mpesa/query', async (req: Request, res: Response) => {
  try {
    const { checkoutRequestId } = req.body;
    
    if (!checkoutRequestId) {
      return res.status(400).json({
        success: false,
        message: 'Checkout request ID is required'
      });
    }

    const result = await mpesaService.queryTransactionStatus(checkoutRequestId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('M-Pesa query error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to query transaction status'
    });
  }
});

/**
 * GET /api/payments/mpesa/transactions
 * Get M-Pesa transactions for reconciliation
 */
router.get('/mpesa/transactions', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, isReconciled } = req.query;
    
    const where: any = {};
    
    if (startDate && endDate) {
      where.transactionDate = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string)
      };
    }
    
    if (isReconciled !== undefined) {
      where.isReconciled = isReconciled === 'true';
    }
    
    const transactions = await prisma.mpesaTransaction.findMany({
      where,
      orderBy: { transactionDate: 'desc' },
      take: 100
    });
    
    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Get M-Pesa transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get M-Pesa transactions'
    });
  }
});

/**
 * POST /api/payments/mpesa/reconcile
 * Mark transactions as reconciled
 */
router.post('/mpesa/reconcile', async (req: Request, res: Response) => {
  try {
    const { transactionIds } = req.body;
    
    if (!Array.isArray(transactionIds) || transactionIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Transaction IDs array is required'
      });
    }

    const result = await prisma.mpesaTransaction.updateMany({
      where: { id: { in: transactionIds } },
      data: { 
        isReconciled: true,
        reconciledAt: new Date()
      }
    });
    
    res.json({
      success: true,
      message: `${result.count} transactions marked as reconciled`
    });
  } catch (error) {
    console.error('Reconciliation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reconcile transactions'
    });
  }
});

export default router;
