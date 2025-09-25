import axios, { AxiosResponse } from 'axios';
import { ApiResponse, PaginatedResponse, Order, Product, PaymentRequest, Payment } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const apiClient = {
  // Products
  getProducts: async (): Promise<Product[]> => {
    const response: AxiosResponse<ApiResponse<Product[]>> = await api.get('/products');
    return response.data.data || [];
  },

  getProduct: async (id: string): Promise<Product> => {
    const response: AxiosResponse<ApiResponse<Product>> = await api.get(`/products/${id}`);
    return response.data.data!;
  },

  // Orders
  createOrder: async (orderData: any): Promise<Order> => {
    const response: AxiosResponse<ApiResponse<Order>> = await api.post('/orders', orderData);
    return response.data.data!;
  },

  getOrders: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    cashierId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PaginatedResponse<Order>> => {
    const response: AxiosResponse<ApiResponse<PaginatedResponse<Order>>> = await api.get('/orders', { params });
    return response.data.data!;
  },

  getOrder: async (id: string): Promise<Order> => {
    const response: AxiosResponse<ApiResponse<Order>> = await api.get(`/orders/${id}`);
    return response.data.data!;
  },

  updateOrder: async (id: string, data: any): Promise<Order> => {
    const response: AxiosResponse<ApiResponse<Order>> = await api.put(`/orders/${id}`, data);
    return response.data.data!;
  },

  cancelOrder: async (id: string): Promise<Order> => {
    const response: AxiosResponse<ApiResponse<Order>> = await api.delete(`/orders/${id}`);
    return response.data.data!;
  },

  getOrderReceipt: async (id: string): Promise<any> => {
    const response: AxiosResponse<ApiResponse<any>> = await api.get(`/orders/${id}/receipt`);
    return response.data.data!;
  },

  // Payments
  initiatePayment: async (paymentData: PaymentRequest): Promise<any> => {
    const response: AxiosResponse<ApiResponse<any>> = await api.post('/payments/initiate', paymentData);
    return response.data.data!;
  },

  getPaymentStatus: async (paymentId: string): Promise<Payment> => {
    const response: AxiosResponse<ApiResponse<Payment>> = await api.get(`/payments/${paymentId}/status`);
    return response.data.data!;
  },

  getOrderPayments: async (orderId: string): Promise<Payment[]> => {
    const response: AxiosResponse<ApiResponse<Payment[]>> = await api.get(`/payments/orders/${orderId}`);
    return response.data.data || [];
  },

  processRefund: async (paymentId: string, amount: number, reason: string): Promise<void> => {
    await api.post('/payments/refund', { paymentId, amount, reason });
  },

  // M-Pesa
  queryMpesaTransaction: async (checkoutRequestId: string): Promise<any> => {
    const response: AxiosResponse<ApiResponse<any>> = await api.post('/payments/mpesa/query', { checkoutRequestId });
    return response.data.data!;
  },

  getMpesaTransactions: async (params?: {
    startDate?: string;
    endDate?: string;
    isReconciled?: boolean;
  }): Promise<any[]> => {
    const response: AxiosResponse<ApiResponse<any[]>> = await api.get('/payments/mpesa/transactions', { params });
    return response.data.data || [];
  },

  reconcileTransactions: async (transactionIds: string[]): Promise<void> => {
    await api.post('/payments/mpesa/reconcile', { transactionIds });
  },

  // Health check
  healthCheck: async (): Promise<any> => {
    const response: AxiosResponse<any> = await api.get('/health');
    return response.data;
  },
};

export default apiClient;
