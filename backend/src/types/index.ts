export interface MpesaConfig {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  environment: 'sandbox' | 'production';
}

export interface MpesaStkPushRequest {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
  orderId: string;
}

export interface MpesaStkPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

export interface MpesaCallbackData {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: Array<{
          Name: string;
          Value: string | number;
        }>;
      };
    };
  };
}

export interface MpesaC2BCallbackData {
  TransactionType: string;
  TransID: string;
  TransTime: string;
  TransAmount: string;
  BusinessShortCode: string;
  BillRefNumber: string;
  InvoiceNumber: string;
  OrgAccountBalance: string;
  ThirdPartyTransID: string;
  MSISDN: string;
  FirstName: string;
  MiddleName: string;
  LastName: string;
}

export interface PaymentRequest {
  orderId: string;
  method: 'cash' | 'mpesa_stk_push' | 'mpesa_c2b';
  amount: number;
  phoneNumber?: string;
  reference?: string;
}

export interface OrderRequest {
  items: Array<{
    productId: string;
    quantity: number;
    price: number;
  }>;
  cashierId: string;
  notes?: string;
  deliveryAddress?: {
    address: string;
    city: string;
    coordinates?: string;
  };
}

export interface DeliveryRequest {
  orderId: string;
  driverId: string;
  address: string;
  city: string;
  coordinates?: string;
  notes?: string;
}

export interface WebhookPayload {
  event: string;
  data: any;
  timestamp: string;
  signature?: string;
}

export interface SocketEvents {
  'order:created': { orderId: string; orderNumber: string };
  'order:updated': { orderId: string; status: string };
  'payment:initiated': { orderId: string; amount: number; method: string };
  'payment:confirmed': { orderId: string; amount: number; reference: string };
  'payment:failed': { orderId: string; reason: string };
  'delivery:assigned': { orderId: string; driverId: string };
  'delivery:dispatched': { orderId: string; driverId: string };
  'delivery:completed': { orderId: string; proofOfDelivery: string };
}
