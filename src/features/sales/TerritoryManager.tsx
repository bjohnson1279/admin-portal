import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { MapPin, CheckCircle, XCircle, Edit, Trash2 } from 'lucide-react';

interface Territory {
  id: string;
  name: string;
  description: string | null;
  assignedRepId: string | null;
  assignedRep?: { email: string; name: string };
  color: string;
  quotaTarget: number;
  isActive: boolean;
}

const api = axios.create({
  baseURL: 'http://localhost:8000',
  headers: {
    Authorization: 'Bearer development-token-123'
  }
});

export default function TerritoryManager() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Territory>>({});

  const { data: territories, isLoading } = useQuery<Territory[]>({
    queryKey: ['territories-list'],
    queryFn: async () => {
      const res = await api.get('/api/v1/sales/territories');
      return res.data;
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string, data: Partial<Territory> }) => {
      await api.put(`/api/v1/sales/territories/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['territories-list'] });
      setEditingId(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/v1/sales/territories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['territories-list'] });
    }
  });

  const handleEdit = (t: Territory) => {
    setEditingId(t.id);
    setEditForm(t);
  };

  const handleSave = () => {
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: editForm });
    }
  };

  if (isLoading) return <div className="p-8">Loading territories...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Territory Management</h2>
          <p className="text-slate-600">Manage sales territories, quotas, and assignments.</p>
        </div>
        <a href="/map" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2">
          <MapPin size={20} />
          Draw New Territory on Map
        </a>
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Territory Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Color</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Assigned Rep</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Monthly Quota</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {territories?.map((t) => (
              <tr key={t.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingId === t.id ? (
                    <input 
                      className="border px-2 py-1 rounded w-full"
                      value={editForm.name || ''}
                      onChange={e => setEditForm({...editForm, name: e.target.value})}
                    />
                  ) : (
                    <span className="font-medium text-slate-900">{t.name}</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingId === t.id ? (
                    <input 
                      type="color"
                      className="w-8 h-8 rounded"
                      value={editForm.color || '#3b82f6'}
                      onChange={e => setEditForm({...editForm, color: e.target.value})}
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full border border-slate-300 shadow-sm" style={{ backgroundColor: t.color }}></div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                  {editingId === t.id ? (
                    <input 
                      className="border px-2 py-1 rounded w-full"
                      placeholder="Rep Email"
                      value={editForm.assignedRepId || ''}
                      onChange={e => setEditForm({...editForm, assignedRepId: e.target.value})}
                    />
                  ) : (
                    t.assignedRep ? t.assignedRep.email : <span className="text-slate-400 italic">Unassigned</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 font-medium">
                  {editingId === t.id ? (
                    <input 
                      type="number"
                      className="border px-2 py-1 rounded w-24"
                      value={editForm.quotaTarget || 0}
                      onChange={e => setEditForm({...editForm, quotaTarget: Number(e.target.value)})}
                    />
                  ) : (
                    `$${Number(t.quotaTarget).toLocaleString()}`
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {editingId === t.id ? (
                    <select 
                      className="border px-2 py-1 rounded"
                      value={editForm.isActive ? 'true' : 'false'}
                      onChange={e => setEditForm({...editForm, isActive: e.target.value === 'true'})}
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  ) : (
                    t.isActive ? 
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800"><CheckCircle size={14}/> Active</span> : 
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800"><XCircle size={14}/> Inactive</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {editingId === t.id ? (
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-slate-700">Cancel</button>
                      <button onClick={handleSave} className="text-indigo-600 hover:text-indigo-900 font-semibold">Save</button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => handleEdit(t)} className="text-slate-500 hover:text-indigo-600">
                        <Edit size={18} />
                      </button>
                      <button onClick={() => deleteMutation.mutate(t.id)} className="text-slate-500 hover:text-red-600">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {territories?.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                  No territories found. Draw some on the map to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
