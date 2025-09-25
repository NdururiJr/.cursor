import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto';
import { MpesaConfig, MpesaStkPushRequest, MpesaStkPushResponse, MpesaCallbackData } from '../types';

export class MpesaService {
  private client: AxiosInstance;
  private config: MpesaConfig;
  private accessToken: string | null = null;
  private tokenExpiry: Date | null = null;

  constructor(config: MpesaConfig) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.environment === 'sandbox' 
        ? 'https://sandbox.safaricom.co.ke'
        : 'https://api.safaricom.co.ke',
      timeout: 30000,
    });
  }

  /**
   * Get OAuth access token from M-Pesa API
   */
  async getAccessToken(): Promise<string> {
    // Check if we have a valid token
    if (this.accessToken && this.tokenExpiry && new Date() < this.tokenExpiry) {
      return this.accessToken;
    }

    try {
      const auth = Buffer.from(`${this.config.consumerKey}:${this.config.consumerSecret}`).toString('base64');
      
      const response = await this.client.post('/oauth/v1/generate?grant_type=client_credentials', {}, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
      });

      this.accessToken = response.data.access_token;
      // Set expiry to 55 minutes (tokens expire in 1 hour)
      this.tokenExpiry = new Date(Date.now() + 55 * 60 * 1000);
      
      return this.accessToken;
    } catch (error) {
      console.error('Failed to get M-Pesa access token:', error);
      throw new Error('Failed to authenticate with M-Pesa API');
    }
  }

  /**
   * Generate timestamp in the format required by M-Pesa
   */
  private generateTimestamp(): string {
    return new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  }

  /**
   * Generate password for STK Push
   */
  private generatePassword(): string {
    const timestamp = this.generateTimestamp();
    const password = Buffer.from(
      `${this.config.shortcode}${this.config.passkey}${timestamp}`
    ).toString('base64');
    return password;
  }

  /**
   * Initiate STK Push (Lipa na M-Pesa Online)
   */
  async initiateStkPush(request: MpesaStkPushRequest): Promise<MpesaStkPushResponse> {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = this.generateTimestamp();
      const password = this.generatePassword();

      const payload = {
        BusinessShortCode: this.config.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(request.amount),
        PartyA: request.phoneNumber,
        PartyB: this.config.shortcode,
        PhoneNumber: request.phoneNumber,
        CallBackURL: this.config.callbackUrl,
        AccountReference: request.accountReference,
        TransactionDesc: request.transactionDesc,
      };

      const response = await this.client.post('/mpesa/stkpush/v1/processrequest', payload, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      console.error('STK Push failed:', error);
      throw new Error('Failed to initiate STK Push');
    }
  }

  /**
   * Process C2B payment callback
   */
  async processC2BCallback(callbackData: any): Promise<{
    transactionId: string;
    amount: number;
    phoneNumber: string;
    accountReference: string;
  }> {
    try {
      return {
        transactionId: callbackData.TransID,
        amount: parseFloat(callbackData.TransAmount),
        phoneNumber: callbackData.MSISDN,
        accountReference: callbackData.BillRefNumber,
      };
    } catch (error) {
      console.error('C2B callback processing failed:', error);
      throw new Error('Failed to process C2B callback');
    }
  }

  /**
   * Process STK Push callback
   */
  async processStkPushCallback(callbackData: MpesaCallbackData): Promise<{
    merchantRequestId: string;
    checkoutRequestId: string;
    resultCode: number;
    resultDesc: string;
    mpesaReceipt?: string;
    transactionDate?: string;
    phoneNumber?: string;
  }> {
    try {
      const stkCallback = callbackData.Body.stkCallback;
      const result: any = {
        merchantRequestId: stkCallback.MerchantRequestID,
        checkoutRequestId: stkCallback.CheckoutRequestID,
        resultCode: stkCallback.ResultCode,
        resultDesc: stkCallback.ResultDesc,
      };

      // Extract additional data from callback metadata if payment was successful
      if (stkCallback.ResultCode === 0 && stkCallback.CallbackMetadata) {
        const metadata = stkCallback.CallbackMetadata.Item;
        metadata.forEach((item: any) => {
          switch (item.Name) {
            case 'MpesaReceiptNumber':
              result.mpesaReceipt = item.Value;
              break;
            case 'TransactionDate':
              result.transactionDate = item.Value;
              break;
            case 'PhoneNumber':
              result.phoneNumber = item.Value;
              break;
          }
        });
      }

      return result;
    } catch (error) {
      console.error('STK Push callback processing failed:', error);
      throw new Error('Failed to process STK Push callback');
    }
  }

  /**
   * Initiate B2C payment (for refunds or driver payouts)
   */
  async initiateB2C(phoneNumber: string, amount: number, remarks: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = this.generateTimestamp();

      const payload = {
        InitiatorName: 'testapi', // This should be your initiator name
        SecurityCredential: 'your-security-credential', // This should be encrypted
        CommandID: 'BusinessPayment',
        Amount: Math.round(amount),
        PartyA: this.config.shortcode,
        PartyB: phoneNumber,
        Remarks: remarks,
        QueueTimeOutURL: `${process.env.WEBHOOK_BASE_URL}/api/payments/mpesa/b2c-timeout`,
        ResultURL: `${process.env.WEBHOOK_BASE_URL}/api/payments/mpesa/b2c-result`,
        Occasion: 'Payment',
      };

      const response = await this.client.post('/mpesa/b2c/v1/paymentrequest', payload, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      console.error('B2C payment failed:', error);
      throw new Error('Failed to initiate B2C payment');
    }
  }

  /**
   * Query transaction status
   */
  async queryTransactionStatus(checkoutRequestId: string): Promise<any> {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = this.generateTimestamp();
      const password = this.generatePassword();

      const payload = {
        BusinessShortCode: this.config.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      };

      const response = await this.client.post('/mpesa/stkpushquery/v1/query', payload, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      console.error('Transaction query failed:', error);
      throw new Error('Failed to query transaction status');
    }
  }

  /**
   * Verify callback signature (for security)
   */
  verifyCallbackSignature(payload: string, signature: string): boolean {
    try {
      const expectedSignature = crypto
        .createHmac('sha256', this.config.consumerSecret)
        .update(payload)
        .digest('hex');
      
      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );
    } catch (error) {
      console.error('Signature verification failed:', error);
      return false;
    }
  }
}
