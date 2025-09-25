export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  sku: string;
  barcode?: string;
  category?: string;
  stock: number;
  isActive: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
  subtotal: number;
  tax: number;
  total: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  cashier?: User;
  driver?: User;
  items: OrderItem[];
  payments: Payment[];
  delivery?: Delivery;
}

export interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  subtotal: number;
  product: Product;
}

export interface Payment {
  id: string;
  amount: number;
  method: 'CASH' | 'MPESA_STK_PUSH' | 'MPESA_C2B' | 'MPESA_B2C';
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  reference?: string;
  mpesaReceipt?: string;
  phoneNumber?: string;
  processedAt?: string;
  createdAt: string;
}

export interface Delivery {
  id: string;
  status: 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED';
  address: string;
  city: string;
  coordinates?: string;
  notes?: string;
  pickupTime?: string;
  deliveredAt?: string;
  proofOfDelivery?: string;
  driver?: User;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'CASHIER' | 'MANAGER' | 'DRIVER' | 'ADMIN';
  isActive: boolean;
}

export interface PaymentRequest {
  orderId: string;
  method: 'cash' | 'mpesa_stk_push' | 'mpesa_c2b';
  amount: number;
  phoneNumber?: string;
  reference?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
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
