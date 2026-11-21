import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import { Megaphone, Plus, Calendar, DollarSign } from 'lucide-react';

const API_BASE = '/api/v1';

export default function CampaignManager() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({ name: '', startDate: '', endDate: '', budget: '' });

  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => {
      // Note: Make sure to include auth token in real implementation
      const res = await axios.get(`${API_BASE}/marketing/campaigns`);
      return res.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return axios.post(`${API_BASE}/marketing/campaigns`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      setIsCreating(false);
      setFormData({ name: '', startDate: '', endDate: '', budget: '' });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-100 text-purple-700 rounded-lg">
            <Megaphone size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Campaign Manager</h1>
            <p className="text-gray-500 text-sm">Create and monitor automated marketing campaigns and follow-ups.</p>
          </div>
        </div>
        <button 
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={18} /> New Campaign
        </button>
      </div>

      {isCreating && (
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-4">
          <h2 className="text-xl font-bold">Create New Campaign</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="campaign-name-input" className="block text-sm font-medium mb-1">Campaign Name</label>
              <input 
                id="campaign-name-input"
                type="text" 
                required 
                className="w-full border p-2 rounded" 
                value={formData.name} 
                onChange={e => setFormData({...formData, name: e.target.value})} 
              />
            </div>
            <div>
              <label htmlFor="campaign-budget-input" className="block text-sm font-medium mb-1">Budget ($)</label>
              <input 
                id="campaign-budget-input"
                type="number" 
                className="w-full border p-2 rounded" 
                value={formData.budget} 
                onChange={e => setFormData({...formData, budget: e.target.value})} 
              />
            </div>
            <div>
              <label htmlFor="campaign-start-date-input" className="block text-sm font-medium mb-1">Start Date</label>
              <input 
                id="campaign-start-date-input"
                type="date" 
                className="w-full border p-2 rounded" 
                value={formData.startDate} 
                onChange={e => setFormData({...formData, startDate: e.target.value})} 
              />
            </div>
            <div>
              <label htmlFor="campaign-end-date-input" className="block text-sm font-medium mb-1">End Date</label>
              <input 
                id="campaign-end-date-input"
                type="date" 
                className="w-full border p-2 rounded" 
                value={formData.endDate} 
                onChange={e => setFormData({...formData, endDate: e.target.value})} 
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" onClick={() => setIsCreating(false)} className="px-4 py-2 text-gray-600 border rounded hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Save</button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div>Loading campaigns...</div>
      ) : (
        <div className="grid gap-4">
          {campaigns.map((camp: any) => (
            <div key={camp.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold">{camp.name}</h3>
                <div className="flex items-center gap-4 text-sm text-gray-500 mt-2">
                  <span className="flex items-center gap-1"><Calendar size={14} /> {camp.startDate ? new Date(camp.startDate).toLocaleDateString() : 'No start date'}</span>
                  <span className="flex items-center gap-1"><DollarSign size={14} /> {camp.budget || '0'}</span>
                </div>
              </div>
              <div>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${camp.status === 'draft' ? 'bg-gray-100 text-gray-700' : 'bg-green-100 text-green-700'}`}>
                  {camp.status}
                </span>
              </div>
            </div>
          ))}
          {campaigns.length === 0 && !isCreating && (
            <div className="text-center p-8 text-gray-500 bg-white rounded-xl border border-gray-200">
              No campaigns found. Create one to get started.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
