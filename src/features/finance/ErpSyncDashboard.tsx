import { useState } from 'react';
import axios from 'axios';
import { useMutation } from '@tanstack/react-query';
import { RefreshCw, Database, Server, Settings } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function ErpSyncDashboard() {
  const [provider, setProvider] = useState('quickbooks');
  const [resourceType, setResourceType] = useState('journal');
  const [resourceId, setResourceId] = useState('');
  const [logs, setLogs] = useState<any[]>([]);

  const syncMutation = useMutation({
    mutationFn: async () => {
      const response = await axios.post(`${API_BASE}/finance/integrations/erp/sync`, {
        provider,
        resourceId,
        resourceType,
        payload: { mocked: true }
      });
      return response.data;
    },
    onSuccess: (data) => {
      setLogs((prev) => [data, ...prev].slice(0, 5));
    }
  });

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-100 text-purple-700 rounded-lg">
            <Database size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">ERP & Accounting Sync</h2>
            <p className="text-sm text-gray-500">Manage integrations with QuickBooks, Xero, and NetSuite.</p>
          </div>
        </div>
        <button className="text-gray-500 hover:text-gray-700 p-2 border border-gray-200 rounded bg-white">
          <Settings size={20} />
        </button>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h3 className="font-semibold text-gray-800 border-b pb-2">Manual Sync Test</h3>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Provider</label>
            <select 
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              <option value="quickbooks">QuickBooks Online</option>
              <option value="xero">Xero</option>
              <option value="netsuite">Oracle NetSuite</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Resource Type</label>
            <select 
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              <option value="journal">Journal Entry</option>
              <option value="invoice">Invoice</option>
              <option value="payment">Payment</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Resource ID</label>
            <input 
              type="text"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              placeholder="e.g. inv-12345"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          <button 
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || !resourceId}
            className="w-full bg-purple-600 text-white font-medium py-2 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <RefreshCw size={18} className={syncMutation.isPending ? "animate-spin" : ""} />
            {syncMutation.isPending ? 'Syncing...' : 'Trigger Sync'}
          </button>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold text-gray-800 border-b pb-2 flex items-center gap-2">
            <Server size={18} className="text-gray-400"/> Recent Sync Logs
          </h3>
          
          <div className="space-y-3">
            {logs.length === 0 ? (
              <p className="text-sm text-gray-500 italic">No recent sync activity.</p>
            ) : (
              logs.map((log, i) => (
                <div key={i} className="p-3 bg-gray-50 border border-gray-100 rounded-lg text-sm">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-semibold capitalize text-gray-700">{log.provider} - {log.resourceType}</span>
                    <span className={`px-2 py-0.5 rounded text-xs ${log.status === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {log.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-gray-500 font-mono text-xs">ID: {log.resourceId}</p>
                  <p className="text-gray-400 text-xs mt-1">{new Date(log.syncTimestamp).toLocaleString()}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
