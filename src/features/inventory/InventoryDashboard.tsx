import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Package, AlertCircle, ShoppingCart } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function InventoryDashboard() {
  const queryClient = useQueryClient();
  const [isCreatingPO, setIsCreatingPO] = useState<string | null>(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/inventory/items`);
      return res.data;
    }
  });

  const { data: pos = [] } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/inventory/purchase-orders`);
      return res.data;
    }
  });

  const createPOMutation = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string, quantity: number }) => {
      return axios.post(`${API_BASE}/inventory/purchase-orders`, { itemId, quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      setIsCreatingPO(null);
    }
  });

  const handleCreatePO = (itemId: string, quantity: number) => {
    createPOMutation.mutate({ itemId, quantity });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      <div className="flex items-center gap-3 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="p-3 bg-blue-100 text-blue-700 rounded-lg">
          <Package size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Management</h1>
          <p className="text-gray-500 text-sm">Track stock levels and manage purchase orders.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Current Stock</h2>
          {isLoading ? (
            <div className="p-4 text-gray-500">Loading inventory...</div>
          ) : (
            <div className="grid gap-3">
              {items.map((item: any) => {
                const isLowStock = item.quantity <= item.minimumThreshold;
                return (
                  <div key={item.id} className={`bg-white p-4 rounded-xl shadow-sm border ${isLowStock ? 'border-red-200' : 'border-gray-200'}`}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-gray-900">{item.name}</h3>
                        <p className="text-sm text-gray-500">SKU: {item.sku}</p>
                      </div>
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${isLowStock ? 'text-red-600' : 'text-gray-900'}`}>
                          {item.quantity}
                        </div>
                        <p className="text-xs text-gray-400">Min: {item.minimumThreshold}</p>
                      </div>
                    </div>
                    {isLowStock && (
                      <div className="mt-4 flex items-center justify-between">
                        <span className="flex items-center gap-1 text-xs text-red-600 font-medium">
                          <AlertCircle size={14} /> Low Stock Alert
                        </span>
                        {isCreatingPO === item.id ? (
                          <div className="flex gap-2">
                            <button onClick={() => setIsCreatingPO(null)} className="text-xs text-gray-500 hover:underline">Cancel</button>
                            <button 
                              onClick={() => handleCreatePO(item.id, Math.max(item.minimumThreshold * 2, 10))}
                              className="text-xs bg-blue-600 text-white px-3 py-1 rounded"
                            >
                              Confirm Draft
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => setIsCreatingPO(item.id)}
                            className="text-xs text-blue-600 border border-blue-600 px-3 py-1 rounded hover:bg-blue-50"
                          >
                            Draft PO
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {items.length === 0 && <div className="text-gray-500 p-4 bg-white rounded border border-gray-200">No items found.</div>}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold">Recent Purchase Orders</h2>
          <div className="grid gap-3">
            {pos.map((po: any) => (
              <div key={po.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-50 rounded text-gray-600">
                    <ShoppingCart size={18} />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800">{po.item?.name || 'Unknown Item'}</h4>
                    <p className="text-sm text-gray-500">Qty: {po.quantity} • {new Date(po.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 text-xs rounded-full font-medium ${
                  po.status === 'draft' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                }`}>
                  {po.status}
                </span>
              </div>
            ))}
            {pos.length === 0 && <div className="text-gray-500 p-4 bg-white rounded border border-gray-200">No active purchase orders.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
