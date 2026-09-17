import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { FileText, CheckCircle, XCircle } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function QuotesList() {
  const queryClient = useQueryClient();

  const { data: quotes, isLoading } = useQuery({
    queryKey: ['quotes'],
    queryFn: async () => (await axios.get(`${API_BASE}/finance/quotes`)).data
  });

  const acceptMutation = useMutation({
    mutationFn: async (id: string) => await axios.patch(`${API_BASE}/finance/quotes/${id}/accept`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotes'] });
    }
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading quotes...</div>;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Quotes & Estimates</h2>
          <p className="text-sm text-gray-500">Manage draft and accepted service quotes.</p>
        </div>
        <button className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors shadow-sm">
          New Quote
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-semibold">
            <tr>
              <th className="px-6 py-4">Customer</th>
              <th className="px-6 py-4">Amount</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {quotes?.map((quote: any) => (
              <tr key={quote.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-900 flex items-center gap-3">
                  <div className="bg-indigo-100 text-indigo-700 p-2 rounded-lg"><FileText size={16} /></div>
                  {quote.customer?.name || 'Unknown Customer'}
                </td>
                <td className="px-6 py-4 font-semibold text-gray-900">
                  {formatCurrency(quote.totalAmount)}
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                    quote.status === 'accepted' ? 'bg-emerald-100 text-emerald-800' :
                    quote.status === 'rejected' ? 'bg-red-100 text-red-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {quote.status.toUpperCase()}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {new Date(quote.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-right space-x-2">
                  {quote.status === 'draft' && (
                    <>
                      <button 
                        onClick={() => acceptMutation.mutate(quote.id)}
                        className="text-emerald-600 hover:bg-emerald-50 px-3 py-1 rounded transition-colors inline-flex items-center gap-1"
                      >
                        <CheckCircle size={16} /> Accept
                      </button>
                      <button className="text-red-600 hover:bg-red-50 px-3 py-1 rounded transition-colors inline-flex items-center gap-1">
                        <XCircle size={16} /> Reject
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {(!quotes || quotes.length === 0) && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                  No quotes found. Create a new quote to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
