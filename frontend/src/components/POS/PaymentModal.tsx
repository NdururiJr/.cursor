import React, { useState } from 'react';
import { X, CreditCard, Smartphone, Banknote, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { PaymentRequest } from '../../types';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  total: number;
  onPaymentInitiated: (paymentData: any) => void;
}

const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  orderId,
  total,
  onPaymentInitiated,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'cash' | 'mpesa_stk_push' | 'mpesa_c2b'>('cash');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handlePayment = async () => {
    if (selectedMethod !== 'cash' && !phoneNumber.trim()) {
      setErrorMessage('Phone number is required for M-Pesa payments');
      return;
    }

    setIsProcessing(true);
    setPaymentStatus('processing');
    setErrorMessage('');

    try {
      const paymentData: PaymentRequest = {
        orderId,
        method: selectedMethod,
        amount: total,
        phoneNumber: selectedMethod !== 'cash' ? phoneNumber : undefined,
      };

      const result = await onPaymentInitiated(paymentData);
      
      if (result.status === 'COMPLETED') {
        setPaymentStatus('success');
        setTimeout(() => {
          onClose();
          resetForm();
        }, 2000);
      } else if (result.status === 'PROCESSING') {
        // For M-Pesa STK Push, show processing state
        setPaymentStatus('processing');
      } else {
        setPaymentStatus('error');
        setErrorMessage(result.message || 'Payment failed');
      }
    } catch (error: any) {
      setPaymentStatus('error');
      setErrorMessage(error.message || 'Payment failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetForm = () => {
    setSelectedMethod('cash');
    setPhoneNumber('');
    setPaymentStatus('idle');
    setErrorMessage('');
  };

  const handleClose = () => {
    if (paymentStatus === 'processing') {
      return; // Don't allow closing during processing
    }
    onClose();
    resetForm();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Payment</h2>
            <button
              onClick={handleClose}
              disabled={paymentStatus === 'processing'}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Order Total */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-lg font-medium text-gray-900">Total Amount:</span>
              <span className="text-2xl font-bold text-primary-600">KES {total.toFixed(2)}</span>
            </div>
          </div>

          {/* Payment Status */}
          {paymentStatus === 'processing' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin mr-3" />
                <div>
                  <p className="font-medium text-blue-900">Processing Payment...</p>
                  <p className="text-sm text-blue-700">
                    {selectedMethod === 'mpesa_stk_push' 
                      ? 'Please check your phone and enter your M-Pesa PIN'
                      : 'Please wait while we process your payment'
                    }
                  </p>
                </div>
              </div>
            </div>
          )}

          {paymentStatus === 'success' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <CheckCircle className="w-5 h-5 text-green-600 mr-3" />
                <div>
                  <p className="font-medium text-green-900">Payment Successful!</p>
                  <p className="text-sm text-green-700">Your order has been confirmed</p>
                </div>
              </div>
            </div>
          )}

          {paymentStatus === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <XCircle className="w-5 h-5 text-red-600 mr-3" />
                <div>
                  <p className="font-medium text-red-900">Payment Failed</p>
                  <p className="text-sm text-red-700">{errorMessage}</p>
                </div>
              </div>
            </div>
          )}

          {/* Payment Methods */}
          {paymentStatus === 'idle' && (
            <>
              <div className="space-y-3 mb-6">
                <h3 className="font-medium text-gray-900">Select Payment Method</h3>
                
                {/* Cash Payment */}
                <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cash"
                    checked={selectedMethod === 'cash'}
                    onChange={(e) => setSelectedMethod(e.target.value as any)}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                    selectedMethod === 'cash' 
                      ? 'border-primary-600 bg-primary-600' 
                      : 'border-gray-300'
                  }`}>
                    {selectedMethod === 'cash' && (
                      <div className="w-2 h-2 bg-white rounded-full mx-auto mt-0.5"></div>
                    )}
                  </div>
                  <Banknote className="w-5 h-5 text-gray-600 mr-3" />
                  <div>
                    <p className="font-medium text-gray-900">Cash Payment</p>
                    <p className="text-sm text-gray-600">Pay with cash at the counter</p>
                  </div>
                </label>

                {/* M-Pesa STK Push */}
                <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="mpesa_stk_push"
                    checked={selectedMethod === 'mpesa_stk_push'}
                    onChange={(e) => setSelectedMethod(e.target.value as any)}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                    selectedMethod === 'mpesa_stk_push' 
                      ? 'border-primary-600 bg-primary-600' 
                      : 'border-gray-300'
                  }`}>
                    {selectedMethod === 'mpesa_stk_push' && (
                      <div className="w-2 h-2 bg-white rounded-full mx-auto mt-0.5"></div>
                    )}
                  </div>
                  <Smartphone className="w-5 h-5 text-gray-600 mr-3" />
                  <div>
                    <p className="font-medium text-gray-900">M-Pesa STK Push</p>
                    <p className="text-sm text-gray-600">Pay with M-Pesa on your phone</p>
                  </div>
                </label>

                {/* M-Pesa C2B */}
                <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="mpesa_c2b"
                    checked={selectedMethod === 'mpesa_c2b'}
                    onChange={(e) => setSelectedMethod(e.target.value as any)}
                    className="sr-only"
                  />
                  <div className={`w-4 h-4 rounded-full border-2 mr-3 ${
                    selectedMethod === 'mpesa_c2b' 
                      ? 'border-primary-600 bg-primary-600' 
                      : 'border-gray-300'
                  }`}>
                    {selectedMethod === 'mpesa_c2b' && (
                      <div className="w-2 h-2 bg-white rounded-full mx-auto mt-0.5"></div>
                    )}
                  </div>
                  <CreditCard className="w-5 h-5 text-gray-600 mr-3" />
                  <div>
                    <p className="font-medium text-gray-900">M-Pesa C2B</p>
                    <p className="text-sm text-gray-600">Pay to our M-Pesa till number</p>
                  </div>
                </label>
              </div>

              {/* Phone Number Input */}
              {(selectedMethod === 'mpesa_stk_push' || selectedMethod === 'mpesa_c2b') && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="07XXXXXXXX"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Enter your M-Pesa registered phone number
                  </p>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
                  <p className="text-sm text-red-700">{errorMessage}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-3">
                <button
                  onClick={handleClose}
                  className="flex-1 py-2 px-4 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePayment}
                  disabled={isProcessing}
                  className="flex-1 py-2 px-4 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <div className="flex items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Processing...
                    </div>
                  ) : (
                    'Process Payment'
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;
