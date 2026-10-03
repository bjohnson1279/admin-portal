import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { ShieldAlert, Trash2, Search, Upload } from 'lucide-react';

interface DoNotKnockRecord {
  id: string;
  address: string;
  reason: string;
  expiresAt: string | null;
  createdAt: string;
}

const api = axios.create({
  baseURL: 'http://localhost:8000',
  headers: {
    Authorization: 'Bearer development-token-123'
  }
});

export default function DoNotKnockManager() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');

  const { data: records, isLoading } = useQuery<DoNotKnockRecord[]>({
    queryKey: ['dnk-list'],
    queryFn: async () => {
      const res = await api.get('/api/v1/sales/territories/dnk');
      return res.data;
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/v1/sales/territories/dnk/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dnk-list'] });
    }
  });

  const filteredRecords = records?.filter(r => 
    r.address.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.reason?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) return <div className="p-8">Loading records...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="text-red-600" />
            Do-Not-Knock Registry
          </h2>
          <p className="text-slate-600">Manage legal exclusions and no-solicitation addresses.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-2">
            <Upload size={18} />
            Bulk Import CSV
          </button>
          <a href="/map" className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium">
            Add Record via Map
          </a>
        </div>
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden border border-slate-200">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <Search size={18} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search by address or reason..."
            className="flex-1 bg-transparent border-none focus:ring-0 text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-white">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Address</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Reason</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Added Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Expires</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {filteredRecords?.map((r) => (
              <tr key={r.id}>
                <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-900">
                  {r.address}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    {r.reason}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                  {new Date(r.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                  {r.expiresAt ? new Date(r.expiresAt).toLocaleDateString() : 'Never'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => deleteMutation.mutate(r.id)} className="text-slate-400 hover:text-red-600 transition-colors">
                    <Trash2 size={18} />
                  </button>
                </td>
              </tr>
            ))}
            {filteredRecords?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                  No records found matching your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
