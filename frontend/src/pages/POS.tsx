import React, { useState, useEffect } from 'react';
import { ShoppingCart, CreditCard, Receipt, Users, Package } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useQuery, useMutation, useQueryClient } from 'react-query';

import ProductGrid from '../components/POS/ProductGrid';
import Cart from '../components/POS/Cart';
import PaymentModal from '../components/POS/PaymentModal';
import { Product, CartItem, Order } from '../types';
import { apiClient } from '../lib/api';
import { useSocket } from '../hooks/useSocket';

const POS: React.FC = () => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [cashierId] = useState('cashier-1'); // In real app, get from auth context

  const queryClient = useQueryClient();
  const { socket, isConnected } = useSocket();

  // Fetch products
  const { data: products = [], isLoading: productsLoading } = useQuery(
    'products',
    apiClient.getProducts,
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  // Create order mutation
  const createOrderMutation = useMutation(apiClient.createOrder, {
    onSuccess: (order) => {
      setCurrentOrder(order);
      setCartItems([]);
      toast.success('Order created successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create order');
    },
  });

  // Initiate payment mutation
  const initiatePaymentMutation = useMutation(apiClient.initiatePayment, {
    onSuccess: (result) => {
      if (result.status === 'COMPLETED') {
        toast.success('Payment completed successfully');
        setIsPaymentModalOpen(false);
        setCurrentOrder(null);
      } else if (result.status === 'PROCESSING') {
        toast.success('Payment initiated. Please check your phone.');
      } else {
        toast.error(result.message || 'Payment failed');
      }
    },
    onError: (error: any) => {
      toast.error(error.message || 'Payment failed');
    },
  });

  // Socket event listeners
  useEffect(() => {
    if (socket) {
      socket.on('payment:confirmed', (data) => {
        if (currentOrder && data.orderId === currentOrder.id) {
          toast.success('Payment confirmed!');
          setIsPaymentModalOpen(false);
          setCurrentOrder(null);
        }
      });

      socket.on('payment:failed', (data) => {
        if (currentOrder && data.orderId === currentOrder.id) {
          toast.error(`Payment failed: ${data.reason}`);
        }
      });

      return () => {
        socket.off('payment:confirmed');
        socket.off('payment:failed');
      };
    }
  }, [socket, currentOrder]);

  const addToCart = (product: Product, quantity: number = 1) => {
    setCartItems(prev => {
      const existingItem = prev.find(item => item.product.id === product.id);
      
      if (existingItem) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity, subtotal: (item.quantity + quantity) * item.price }
            : item
        );
      } else {
        return [...prev, {
          product,
          quantity,
          price: product.price,
          subtotal: product.price * quantity
        }];
      }
    });
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setCartItems(prev =>
      prev.map(item =>
        item.product.id === productId
          ? { ...item, quantity, subtotal: quantity * item.price }
          : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCartItems(prev => prev.filter(item => item.product.id !== productId));
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    try {
      const orderData = {
        items: cartItems.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
          price: item.price
        })),
        cashierId,
        notes: ''
      };

      await createOrderMutation.mutateAsync(orderData);
    } catch (error) {
      console.error('Checkout error:', error);
    }
  };

  const handlePayment = async (paymentData: any) => {
    if (!currentOrder) {
      toast.error('No order to pay for');
      return;
    }

    try {
      const result = await initiatePaymentMutation.mutateAsync({
        ...paymentData,
        orderId: currentOrder.id
      });
      return result;
    } catch (error) {
      console.error('Payment error:', error);
      throw error;
    }
  };

  const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const tax = subtotal * 0.16;
  const total = subtotal + tax;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <h1 className="text-xl font-bold text-gray-900">POS System</h1>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
              </div>
              <div className="text-sm text-gray-600">
                Cashier: {cashierId}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-8rem)]">
          {/* Products Section */}
          <div className="lg:col-span-2">
            <ProductGrid
              products={products}
              onAddToCart={addToCart}
              cartItems={cartItems}
            />
          </div>

          {/* Cart Section */}
          <div className="lg:col-span-1">
            <Cart
              items={cartItems}
              onUpdateQuantity={updateCartQuantity}
              onRemoveItem={removeFromCart}
              onClearCart={clearCart}
            />

            {/* Checkout Button */}
            {cartItems.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="bg-white rounded-lg shadow p-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span>Subtotal:</span>
                    <span>KES {subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>VAT (16%):</span>
                    <span>KES {tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-semibold border-t pt-2">
                    <span>Total:</span>
                    <span className="text-primary-600">KES {total.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={createOrderMutation.isLoading}
                  className="w-full py-3 px-4 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {createOrderMutation.isLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Creating Order...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 mr-2" />
                      Checkout
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {currentOrder && (
        <PaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          orderId={currentOrder.id}
          total={currentOrder.total}
          onPaymentInitiated={handlePayment}
        />
      )}

      {/* Auto-open payment modal when order is created */}
      {currentOrder && !isPaymentModalOpen && (
        <div className="fixed bottom-4 right-4">
          <button
            onClick={() => setIsPaymentModalOpen(true)}
            className="bg-primary-600 text-white px-6 py-3 rounded-lg shadow-lg hover:bg-primary-700 flex items-center"
          >
            <CreditCard className="w-4 h-4 mr-2" />
            Pay Order {currentOrder.orderNumber}
          </button>
        </div>
      )}
    </div>
  );
};

export default POS;
