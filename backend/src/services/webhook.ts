import axios from 'axios';
import { WebhookPayload } from '../types';

export class WebhookService {
  private webhookUrls: Record<string, string>;

  constructor() {
    this.webhookUrls = {
      'order:created': process.env.WEBHOOK_ORDER_CREATED || '',
      'payment:confirmed': process.env.WEBHOOK_PAYMENT_CONFIRMED || '',
      'payment:failed': process.env.WEBHOOK_PAYMENT_FAILED || '',
      'delivery:dispatched': process.env.WEBHOOK_DELIVERY_DISPATCHED || '',
      'delivery:completed': process.env.WEBHOOK_DELIVERY_COMPLETED || '',
    };
  }

  /**
   * Send webhook to n8n or other automation systems
   */
  async sendWebhook(event: string, data: any): Promise<void> {
    const webhookUrl = this.webhookUrls[event];
    
    if (!webhookUrl) {
      console.log(`No webhook URL configured for event: ${event}`);
      return;
    }

    try {
      const payload: WebhookPayload = {
        event,
        data,
        timestamp: new Date().toISOString(),
      };

      const response = await axios.post(webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'POS-System/1.0',
        },
        timeout: 10000, // 10 seconds timeout
      });

      console.log(`Webhook sent successfully for event ${event}:`, response.status);
    } catch (error) {
      console.error(`Failed to send webhook for event ${event}:`, error.message);
      // Don't throw error - webhook failures shouldn't break the main flow
    }
  }

  /**
   * Send webhook with retry logic
   */
  async sendWebhookWithRetry(event: string, data: any, maxRetries: number = 3): Promise<void> {
    let retries = 0;
    
    while (retries < maxRetries) {
      try {
        await this.sendWebhook(event, data);
        return; // Success
      } catch (error) {
        retries++;
        if (retries >= maxRetries) {
          console.error(`Webhook failed after ${maxRetries} retries for event ${event}`);
          return;
        }
        
        // Exponential backoff
        const delay = Math.pow(2, retries) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Test webhook connectivity
   */
  async testWebhook(event: string): Promise<boolean> {
    const webhookUrl = this.webhookUrls[event];
    
    if (!webhookUrl) {
      return false;
    }

    try {
      const testPayload: WebhookPayload = {
        event: 'test',
        data: { message: 'Webhook connectivity test' },
        timestamp: new Date().toISOString(),
      };

      await axios.post(webhookUrl, testPayload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'POS-System/1.0',
        },
        timeout: 5000,
      });

      return true;
    } catch (error) {
      console.error(`Webhook test failed for event ${event}:`, error.message);
      return false;
    }
  }
}
