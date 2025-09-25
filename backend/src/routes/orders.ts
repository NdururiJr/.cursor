import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { WebhookService } from '../services/webhook';
import { SocketService } from '../services/socket';
import Joi from 'joi';

const router = Router();
const prisma = new PrismaClient();

// Validation schemas
const createOrderSchema = Joi.object({
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().required(),
      quantity: Joi.number().integer().positive().required(),
      price: Joi.number().positive().required()
    })
  ).min(1).required(),
  cashierId: Joi.string().required(),
  notes: Joi.string().optional(),
  deliveryAddress: Joi.object({
    address: Joi.string().required(),
    city: Joi.string().required(),
    coordinates: Joi.string().optional()
  }).optional()
});

const updateOrderSchema = Joi.object({
  status: Joi.string().valid(
    'PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 
    'DISPATCHED', 'DELIVERED', 'CANCELLED'
  ).optional(),
  notes: Joi.string().optional(),
  driverId: Joi.string().optional()
});

/**
 * POST /api/orders
 * Create a new order
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { error, value } = createOrderSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(d => d.message)
      });
    }

    // Calculate totals
    const subtotal = value.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const tax = subtotal * 0.16; // 16% VAT
    const total = subtotal + tax;

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

    // Create order with items
    const order = await prisma.order.create({
      data: {
        orderNumber,
        subtotal,
        tax,
        total,
        notes: value.notes,
        cashierId: value.cashierId,
        items: {
          create: value.items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity
          }))
        },
        delivery: value.deliveryAddress ? {
          create: {
            address: value.deliveryAddress.address,
            city: value.deliveryAddress.city,
            coordinates: value.deliveryAddress.coordinates
          }
        } : undefined
      },
      include: {
        items: {
          include: {
            product: true
          }
        },
        cashier: true,
        delivery: true
      }
    });

    // Emit socket event
    // socketService.emit('order:created', { orderId: order.id, orderNumber: order.orderNumber });

    // Send webhook
    // webhookService.sendWebhook('order:created', {
    //   orderId: order.id,
    //   orderNumber: order.orderNumber,
    //   total: order.total,
    //   cashierId: order.cashierId
    // });

    res.status(201).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Order creation failed'
    });
  }
});

/**
 * GET /api/orders
 * Get all orders with pagination and filters
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { 
      page = '1', 
      limit = '20', 
      status, 
      cashierId, 
      driverId,
      startDate,
      endDate 
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (cashierId) {
      where.cashierId = cashierId;
    }

    if (driverId) {
      where.driverId = driverId;
    }

    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string)
      };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: {
            include: {
              product: true
            }
          },
          cashier: true,
          driver: true,
          payments: true,
          delivery: true
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.order.count({ where })
    ]);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get orders'
    });
  }
});

/**
 * GET /api/orders/:id
 * Get order by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true
          }
        },
        cashier: true,
        driver: true,
        payments: true,
        delivery: true
      }
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get order'
    });
  }
});

/**
 * PUT /api/orders/:id
 * Update order
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { error, value } = updateOrderSchema.validate(req.body);
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(d => d.message)
      });
    }

    const order = await prisma.order.update({
      where: { id },
      data: value,
      include: {
        items: {
          include: {
            product: true
          }
        },
        cashier: true,
        driver: true,
        payments: true,
        delivery: true
      }
    });

    // Emit socket event
    // socketService.emit('order:updated', { orderId: order.id, status: order.status });

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Update order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order'
    });
  }
});

/**
 * DELETE /api/orders/:id
 * Cancel order
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { payments: true }
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if order can be cancelled
    if (order.status === 'DELIVERED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel delivered order'
      });
    }

    // Check if order has completed payments
    const completedPayments = order.payments.filter(p => p.status === 'COMPLETED');
    if (completedPayments.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel order with completed payments. Process refund instead.'
      });
    }

    const updatedOrder = await prisma.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: {
        items: {
          include: {
            product: true
          }
        },
        cashier: true,
        driver: true,
        payments: true,
        delivery: true
      }
    });

    // Emit socket event
    // socketService.emit('order:updated', { orderId: order.id, status: 'CANCELLED' });

    res.json({
      success: true,
      data: updatedOrder
    });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel order'
    });
  }
});

/**
 * GET /api/orders/:id/receipt
 * Generate receipt for order
 */
router.get('/:id/receipt', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true
          }
        },
        cashier: true,
        payments: {
          where: { status: 'COMPLETED' }
        }
      }
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const receipt = {
      orderNumber: order.orderNumber,
      date: order.createdAt,
      cashier: order.cashier?.name,
      items: order.items.map(item => ({
        name: item.product.name,
        quantity: item.quantity,
        price: item.price,
        subtotal: item.subtotal
      })),
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
      payments: order.payments.map(payment => ({
        method: payment.method,
        amount: payment.amount,
        reference: payment.reference,
        mpesaReceipt: payment.mpesaReceipt
      }))
    };

    res.json({
      success: true,
      data: receipt
    });
  } catch (error) {
    console.error('Generate receipt error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate receipt'
    });
  }
});

export default router;
