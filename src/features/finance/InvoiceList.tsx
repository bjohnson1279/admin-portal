import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { CheckCircle, Clock } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function InvoiceList() {
  const queryClient = useQueryClient();

  const { data: invoices, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => (await axios.get(`${API_BASE}/finance/invoices`)).data
  });

  const markPaidMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.patch(`${API_BASE}/finance/invoices/${id}/status`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['finance_report'] });
    }
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading invoices...</div>;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
        <h3 className="font-bold text-gray-800">All Invoices</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-gray-700 uppercase font-semibold border-b border-gray-200">
            <tr>
              <th className="px-6 py-4">Invoice ID</th>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4">Customer</th>
              <th className="px-6 py-4">Amount</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {invoices?.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                  No invoices found.
                </td>
              </tr>
            )}
            {invoices?.map((inv: any) => (
              <tr key={inv.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 font-mono text-xs text-gray-500 uppercase">
                  {inv.id.substring(0, 8)}
                </td>
                <td className="px-6 py-4">
                  {new Date(inv.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 font-medium text-gray-900">
                  {inv.job?.customer?.name || 'Unknown Client'}
                </td>
                <td className="px-6 py-4 font-medium text-gray-900">
                  {formatCurrency(Number(inv.totalAmount))}
                </td>
                <td className="px-6 py-4">
                  {inv.status === 'paid' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      <CheckCircle size={14} />
                      Paid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                      <Clock size={14} />
                      Unpaid
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  {inv.status === 'unpaid' && (
                    <button
                      onClick={() => markPaidMutation.mutate(inv.id)}
                      disabled={markPaidMutation.isPending}
                      className="text-sm font-medium text-emerald-600 hover:text-emerald-800 disabled:opacity-50"
                    >
                      {markPaidMutation.isPending ? 'Updating...' : 'Mark as Paid'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
