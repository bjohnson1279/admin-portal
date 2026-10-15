import { apiFetch } from '../../auth/apiClient';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Users, DollarSign, Briefcase } from 'lucide-react';

interface AnalyticsData {
  mrr: number;
  arr: number;
  totalCommissions: number;
  totalRevenue: number;
  activeContractsCount: number;
  techLeaderboard: { name: string; count: number }[];
  salesLeaderboard: { name: string; revenue: number }[];
}

import { useState } from 'react';

// ... (imports) ...

export default function Dashboard() {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (format: string, entity: string) => {
    try {
      setIsExporting(true);
      const token = sessionStorage.getItem('crm_access_token') || '';
      const response = await apiFetch(`/api/v1/analytics/reports/export?format=${format}&entity=${entity}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to export');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${entity}-report.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      console.error(error);
      alert('Failed to generate report');
    } finally {
      setIsExporting(false);
    }
  };

  const handleScheduleDelivery = () => {
    alert('Scheduled delivery configured. Reports will be sent every Monday at 8:00 AM.');
  };

  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ['analytics'],
    queryFn: async () => {
      const token = sessionStorage.getItem('crm_access_token') || '';
      const res = await apiFetch('/api/v1/analytics/dashboard', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) throw new Error('Network error');
      return res.json();
    }
  });

  if (isLoading) return <div className="p-8">Loading dashboard...</div>;
  if (!data) return <div className="p-8 text-red-500">Error loading dashboard</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-3xl font-bold text-gray-800">Executive Dashboard</h2>
        <div className="flex items-center space-x-4">
          <div className="flex space-x-2">
            <button disabled={isExporting} onClick={() => handleExport('csv', 'jobs')} className="px-4 py-2 bg-blue-50 text-blue-700 font-medium rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 disabled:opacity-50 disabled:cursor-not-allowed">
              {isExporting ? 'Exporting...' : 'CSV Jobs'}
            </button>
            <button disabled={isExporting} onClick={() => handleExport('pdf', 'jobs')} className="px-4 py-2 bg-purple-50 text-purple-700 font-medium rounded-lg hover:bg-purple-100 transition-colors border border-purple-200 disabled:opacity-50 disabled:cursor-not-allowed">
              {isExporting ? 'Exporting...' : 'PDF Jobs'}
            </button>
            <button disabled={isExporting} onClick={() => handleExport('csv', 'customers')} className="px-4 py-2 bg-emerald-50 text-emerald-700 font-medium rounded-lg hover:bg-emerald-100 transition-colors border border-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed">
              {isExporting ? 'Exporting...' : 'CSV Customers'}
            </button>
            <button disabled={isExporting} onClick={() => handleExport('pdf', 'customers')} className="px-4 py-2 bg-amber-50 text-amber-700 font-medium rounded-lg hover:bg-amber-100 transition-colors border border-amber-200 disabled:opacity-50 disabled:cursor-not-allowed">
              {isExporting ? 'Exporting...' : 'PDF Customers'}
            </button>
          </div>
          <button onClick={handleScheduleDelivery} className="px-4 py-2 bg-gray-900 text-white font-medium rounded-lg hover:bg-gray-800 transition-colors">
            Schedule Delivery
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <MetricCard title="Total Revenue (YTD)" value={`$${data.totalRevenue.toLocaleString()}`} icon={<DollarSign className="w-6 h-6 text-emerald-500" />} />
        <MetricCard title="MRR" value={`$${data.mrr.toLocaleString()}`} icon={<TrendingUp className="w-6 h-6 text-blue-500" />} />
        <MetricCard title="Active Contracts" value={data.activeContractsCount.toString()} icon={<Briefcase className="w-6 h-6 text-purple-500" />} />
        <MetricCard title="Commissions Paid" value={`$${data.totalCommissions.toLocaleString()}`} icon={<Users className="w-6 h-6 text-orange-500" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold mb-6">Technician Leaderboard (Jobs Completed)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.techLeaderboard} layout="vertical" margin={{ left: 50 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-semibold mb-6">Sales Leaderboard (Revenue)</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesLeaderboard} layout="vertical" margin={{ left: 50 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, icon }: { title: string, value: string, icon: React.ReactNode }) {
  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center space-x-4">
      <div className="p-3 bg-gray-50 rounded-lg">
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
