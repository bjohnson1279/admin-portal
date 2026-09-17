import React, { useState } from 'react';
import axios from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, DollarSign } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

interface PaymentCaptureModalProps {
  invoiceId: string;
  customerId: string;
  amountOwed: number;
  onClose: () => void;
}

export default function PaymentCaptureModal({ invoiceId, customerId, amountOwed, onClose }: PaymentCaptureModalProps) {
  const [method, setMethod] = useState('credit_card');
  const [amount, setAmount] = useState(amountOwed.toString());
  const queryClient = useQueryClient();

  const payMutation = useMutation({
    mutationFn: async () => {
      return await axios.post(`${API_BASE}/finance/payments`, {
        invoiceId,
        customerId,
        amount: parseFloat(amount),
        method
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance_report'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      onClose();
    }
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <DollarSign size={18} className="text-emerald-600" />
            Capture Payment
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount to Charge</label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-gray-500">$</span>
              <input 
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                step="0.01"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select 
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            >
              <option value="credit_card">Credit Card (Stripe)</option>
              <option value="ach">ACH Bank Transfer</option>
              <option value="check">Check</option>
              <option value="cash">Cash</option>
            </select>
          </div>

          <div className="pt-4">
            <button 
              onClick={() => payMutation.mutate()}
              disabled={payMutation.isPending}
              className="w-full bg-emerald-600 text-white font-medium py-2 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
            >
              {payMutation.isPending ? 'Processing...' : `Charge $${parseFloat(amount).toFixed(2)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
