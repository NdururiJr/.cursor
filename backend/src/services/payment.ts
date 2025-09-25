import { PrismaClient } from '@prisma/client';
import { MpesaService } from './mpesa';
import { PaymentRequest, MpesaCallbackData } from '../types';
import { Queue } from 'bullmq';
import { WebhookService } from './webhook';
import { SocketService } from './socket';

export class PaymentService {
  private prisma: PrismaClient;
  private mpesaService: MpesaService;
  private webhookService: WebhookService;
  private socketService: SocketService;
  private paymentQueue: Queue;

  constructor(
    prisma: PrismaClient,
    mpesaService: MpesaService,
    webhookService: WebhookService,
    socketService: SocketService,
    paymentQueue: Queue
  ) {
    this.prisma = prisma;
    this.mpesaService = mpesaService;
    this.webhookService = webhookService;
    this.socketService = socketService;
    this.paymentQueue = paymentQueue;
  }

  /**
   * Initiate payment for an order
   */
  async initiatePayment(request: PaymentRequest): Promise<{
    paymentId: string;
    status: string;
    reference?: string;
    message?: string;
  }> {
    try {
      // Get order details
      const order = await this.prisma.order.findUnique({
        where: { id: request.orderId },
        include: { payments: true }
      });

      if (!order) {
        throw new Error('Order not found');
      }

      // Check if order already has a completed payment
      const completedPayment = order.payments.find(p => p.status === 'COMPLETED');
      if (completedPayment) {
        throw new Error('Order already has a completed payment');
      }

      // Create payment record
      const payment = await this.prisma.payment.create({
        data: {
          orderId: request.orderId,
          amount: request.amount,
          method: request.method.toUpperCase() as any,
          status: 'PENDING',
          phoneNumber: request.phoneNumber,
          reference: request.reference,
        }
      });

      let result: any = {
        paymentId: payment.id,
        status: 'PENDING',
      };

      // Handle different payment methods
      switch (request.method) {
        case 'cash':
          // For cash payments, mark as completed immediately
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: { 
              status: 'COMPLETED',
              processedAt: new Date(),
              reference: `CASH-${Date.now()}`
            }
          });

          await this.prisma.order.update({
            where: { id: request.orderId },
            data: { status: 'CONFIRMED' }
          });

          result.status = 'COMPLETED';
          result.reference = `CASH-${Date.now()}`;

          // Emit socket event
          this.socketService.emit('payment:confirmed', {
            orderId: request.orderId,
            amount: request.amount,
            reference: result.reference
          });

          // Send webhook
          await this.webhookService.sendWebhook('payment:confirmed', {
            orderId: request.orderId,
            paymentId: payment.id,
            amount: request.amount,
            method: 'cash',
            reference: result.reference
          });

          break;

        case 'mpesa_stk_push':
          if (!request.phoneNumber) {
            throw new Error('Phone number required for M-Pesa STK Push');
          }

          try {
            const stkResponse = await this.mpesaService.initiateStkPush({
              phoneNumber: request.phoneNumber,
              amount: request.amount,
              accountReference: `ORDER-${order.orderNumber}`,
              transactionDesc: `Payment for Order ${order.orderNumber}`,
              orderId: request.orderId,
            });

            // Update payment with M-Pesa reference
            await this.prisma.payment.update({
              where: { id: payment.id },
              data: {
                reference: stkResponse.CheckoutRequestID,
                callbackData: {
                  merchantRequestId: stkResponse.MerchantRequestID,
                  checkoutRequestId: stkResponse.CheckoutRequestID,
                }
              }
            });

            result.status = 'PROCESSING';
            result.reference = stkResponse.CheckoutRequestID;
            result.message = stkResponse.CustomerMessage;

            // Emit socket event
            this.socketService.emit('payment:initiated', {
              orderId: request.orderId,
              amount: request.amount,
              method: 'mpesa_stk_push'
            });

          } catch (error) {
            await this.prisma.payment.update({
              where: { id: payment.id },
              data: { status: 'FAILED' }
            });

            throw new Error(`M-Pesa STK Push failed: ${error.message}`);
          }
          break;

        case 'mpesa_c2b':
          // For C2B, we wait for the customer to pay and then process the callback
          result.status = 'PENDING';
          result.message = 'Please pay to our M-Pesa till number and we will process your payment';
          break;

        default:
          throw new Error('Invalid payment method');
      }

      return result;

    } catch (error) {
      console.error('Payment initiation failed:', error);
      throw error;
    }
  }

  /**
   * Process M-Pesa STK Push callback
   */
  async processStkPushCallback(callbackData: MpesaCallbackData): Promise<void> {
    try {
      const processedData = await this.mpesaService.processStkPushCallback(callbackData);
      
      // Find payment by checkout request ID
      const payment = await this.prisma.payment.findFirst({
        where: { reference: processedData.checkoutRequestId },
        include: { order: true }
      });

      if (!payment) {
        console.error('Payment not found for checkout request:', processedData.checkoutRequestId);
        return;
      }

      // Update payment status based on result code
      if (processedData.resultCode === 0) {
        // Payment successful
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'COMPLETED',
            mpesaReceipt: processedData.mpesaReceipt,
            phoneNumber: processedData.phoneNumber,
            processedAt: new Date(),
            callbackData: processedData
          }
        });

        // Update order status
        await this.prisma.order.update({
          where: { id: payment.orderId },
          data: { status: 'CONFIRMED' }
        });

        // Create M-Pesa transaction record
        await this.prisma.mpesaTransaction.create({
          data: {
            transactionType: 'STK_PUSH',
            amount: payment.amount,
            phoneNumber: processedData.phoneNumber || '',
            accountReference: `ORDER-${payment.order.orderNumber}`,
            transactionDesc: `Payment for Order ${payment.order.orderNumber}`,
            merchantRequestId: processedData.merchantRequestId,
            checkoutRequestId: processedData.checkoutRequestId,
            mpesaReceipt: processedData.mpesaReceipt,
            transactionDate: processedData.transactionDate ? new Date(processedData.transactionDate) : new Date(),
            resultCode: processedData.resultCode,
            resultDesc: processedData.resultDesc,
            callbackMetadata: processedData,
            isReconciled: false
          }
        });

        // Emit socket event
        this.socketService.emit('payment:confirmed', {
          orderId: payment.orderId,
          amount: payment.amount,
          reference: processedData.mpesaReceipt
        });

        // Send webhook
        await this.webhookService.sendWebhook('payment:confirmed', {
          orderId: payment.orderId,
          paymentId: payment.id,
          amount: payment.amount,
          method: 'mpesa_stk_push',
          reference: processedData.mpesaReceipt,
          mpesaReceipt: processedData.mpesaReceipt
        });

      } else {
        // Payment failed
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: 'FAILED',
            callbackData: processedData
          }
        });

        // Emit socket event
        this.socketService.emit('payment:failed', {
          orderId: payment.orderId,
          reason: processedData.resultDesc
        });

        // Send webhook
        await this.webhookService.sendWebhook('payment:failed', {
          orderId: payment.orderId,
          paymentId: payment.id,
          reason: processedData.resultDesc
        });
      }

    } catch (error) {
      console.error('STK Push callback processing failed:', error);
      throw error;
    }
  }

  /**
   * Process M-Pesa C2B callback
   */
  async processC2BCallback(callbackData: any): Promise<void> {
    try {
      const processedData = await this.mpesaService.processC2BCallback(callbackData);
      
      // Find order by account reference
      const orderNumber = processedData.accountReference.replace('ORDER-', '');
      const order = await this.prisma.order.findUnique({
        where: { orderNumber },
        include: { payments: true }
      });

      if (!order) {
        console.error('Order not found for account reference:', processedData.accountReference);
        return;
      }

      // Check if payment already exists
      const existingPayment = order.payments.find(p => 
        p.mpesaReceipt === processedData.transactionId
      );

      if (existingPayment) {
        console.log('Payment already processed for transaction:', processedData.transactionId);
        return;
      }

      // Create payment record
      const payment = await this.prisma.payment.create({
        data: {
          orderId: order.id,
          amount: processedData.amount,
          method: 'MPESA_C2B',
          status: 'COMPLETED',
          mpesaReceipt: processedData.transactionId,
          phoneNumber: processedData.phoneNumber,
          processedAt: new Date(),
          callbackData: callbackData
        }
      });

      // Update order status
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'CONFIRMED' }
      });

      // Create M-Pesa transaction record
      await this.prisma.mpesaTransaction.create({
        data: {
          transactionType: 'C2B',
          amount: processedData.amount,
          phoneNumber: processedData.phoneNumber,
          accountReference: processedData.accountReference,
          transactionDesc: `Payment for Order ${order.orderNumber}`,
          mpesaReceipt: processedData.transactionId,
          transactionDate: new Date(),
          resultCode: 0,
          resultDesc: 'Success',
          callbackMetadata: callbackData,
          isReconciled: false
        }
      });

      // Emit socket event
      this.socketService.emit('payment:confirmed', {
        orderId: order.id,
        amount: processedData.amount,
        reference: processedData.transactionId
      });

      // Send webhook
      await this.webhookService.sendWebhook('payment:confirmed', {
        orderId: order.id,
        paymentId: payment.id,
        amount: processedData.amount,
        method: 'mpesa_c2b',
        reference: processedData.transactionId,
        mpesaReceipt: processedData.transactionId
      });

    } catch (error) {
      console.error('C2B callback processing failed:', error);
      throw error;
    }
  }

  /**
   * Process refund
   */
  async processRefund(paymentId: string, amount: number, reason: string): Promise<void> {
    try {
      const payment = await this.prisma.payment.findUnique({
        where: { id: paymentId },
        include: { order: true }
      });

      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'COMPLETED') {
        throw new Error('Can only refund completed payments');
      }

      if (payment.method === 'CASH') {
        // For cash refunds, just update the payment status
        await this.prisma.payment.update({
          where: { id: paymentId },
          data: { status: 'REFUNDED' }
        });
      } else if (payment.method === 'MPESA_STK_PUSH' || payment.method === 'MPESA_C2B') {
        // For M-Pesa refunds, initiate B2C payment
        if (!payment.phoneNumber) {
          throw new Error('Phone number required for M-Pesa refund');
        }

        const b2cResponse = await this.mpesaService.initiateB2C(
          payment.phoneNumber,
          amount,
          `Refund for Order ${payment.order.orderNumber} - ${reason}`
        );

        // Create refund payment record
        await this.prisma.payment.create({
          data: {
            orderId: payment.orderId,
            amount: -amount, // Negative amount for refund
            method: 'MPESA_B2C',
            status: 'PROCESSING',
            reference: b2cResponse.OriginatorConversationID,
            phoneNumber: payment.phoneNumber,
            callbackData: b2cResponse
          }
        });
      }

    } catch (error) {
      console.error('Refund processing failed:', error);
      throw error;
    }
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(paymentId: string): Promise<any> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true }
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    return {
      id: payment.id,
      status: payment.status,
      amount: payment.amount,
      method: payment.method,
      reference: payment.reference,
      mpesaReceipt: payment.mpesaReceipt,
      phoneNumber: payment.phoneNumber,
      processedAt: payment.processedAt,
      createdAt: payment.createdAt
    };
  }
}
