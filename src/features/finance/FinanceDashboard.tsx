import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { TrendingUp, DollarSign, FileText, AlertCircle } from 'lucide-react';
import InvoiceList from './InvoiceList';

const API_BASE = 'http://localhost:8002/api/v1';

export default function FinanceDashboard() {
  const { data: report, isLoading } = useQuery({
    queryKey: ['finance_report'],
    queryFn: async () => (await axios.get(`${API_BASE}/finance/report`)).data
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading financial data...</div>;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-100 text-emerald-700 rounded-lg">
            <TrendingUp size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Financial Reports</h1>
            <p className="text-gray-500 text-sm">Revenue metrics, recurring subscriptions, and outstanding invoices.</p>
          </div>
        </div>
        <button className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-emerald-700 transition-colors shadow-sm">
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><DollarSign size={20} /></div>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-full">+12%</span>
          </div>
          <h3 className="text-gray-500 text-sm font-medium">Monthly Recurring Revenue (MRR)</h3>
          <p className="text-3xl font-bold text-gray-900 mt-1">{formatCurrency(report.mrr)}</p>
          <p className="text-xs text-gray-400 mt-2">Annualized (ARR): {formatCurrency(report.arr)}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-purple-50 text-purple-600 rounded-lg"><FileText size={20} /></div>
          </div>
          <h3 className="text-gray-500 text-sm font-medium">Active Subscriptions</h3>
          <p className="text-3xl font-bold text-gray-900 mt-1">{report.activeContractsCount}</p>
          <p className="text-xs text-gray-400 mt-2">Across all locations</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-red-50 text-red-600 rounded-lg"><AlertCircle size={20} /></div>
          </div>
          <h3 className="text-gray-500 text-sm font-medium">Commissions Paid (YTD)</h3>
          <p className="text-3xl font-bold text-gray-900 mt-1">{formatCurrency(report.totalCommissions)}</p>
          <p className="text-xs text-gray-400 mt-2">To field sales representatives</p>
        </div>
      </div>

      <div className="mt-8">
        <InvoiceList />
      </div>
    </div>
  );
}
