import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Package, AlertCircle, ShoppingCart, ShieldCheck, Download } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function InventoryDashboard() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'inventory' | 'epa'>('inventory');
  const [isCreatingPO, setIsCreatingPO] = useState<string | null>(null);

  // EPA Report Filters
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [chemicalFilter, setChemicalFilter] = useState<string>('');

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

  // EPA Compliance Report Query
  const { data: epaReport, isLoading: isEpaLoading } = useQuery({
    queryKey: ['epa-report', startDate, endDate, chemicalFilter],
    queryFn: async () => {
      const params: any = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (chemicalFilter) params.chemicalName = chemicalFilter;

      const res = await axios.get(`${API_BASE}/inventory/epa-report`, { params });
      return res.data;
    },
    enabled: activeTab === 'epa',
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

  const exportCsv = () => {
    if (!epaReport?.records || epaReport.records.length === 0) return;

    const headers = [
      'Record ID',
      'Date / Time',
      'Chemical Name',
      'EPA Registration #',
      'Quantity Used',
      'Unit',
      'Target Pests',
      'Job ID',
      'Technician ID',
      'Notes'
    ];

    const rows = epaReport.records.map((r: any) => [
      `"${r.id || ''}"`,
      `"${r.appliedAt || r.createdAt || ''}"`,
      `"${(r.chemicalName || '').replace(/"/g, '""')}"`,
      `"${(r.epaRegistrationNo || 'N/A').replace(/"/g, '""')}"`,
      r.quantityUsed || 0,
      `"${r.unit || ''}"`,
      `"${Array.isArray(r.targetPests) ? r.targetPests.join('; ') : (r.targetPests || '')}"`,
      `"${r.jobId || ''}"`,
      `"${r.technicianId || ''}"`,
      `"${(r.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((row: any[]) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `EPA_Compliance_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-100 text-blue-700 rounded-lg">
            <Package size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Inventory Management & Chemical Tracking</h1>
            <p className="text-gray-500 text-sm">Real-time warehouse stock levels, automated purchase orders, and EPA compliance.</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 rounded-md text-sm font-semibold transition-all ${
              activeTab === 'inventory' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Warehouse Stock
          </button>
          <button
            onClick={() => setActiveTab('epa')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold transition-all ${
              activeTab === 'epa' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <ShieldCheck size={16} /> EPA Compliance
          </button>
        </div>
      </div>

      {activeTab === 'inventory' ? (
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
                          {item.location && <p className="text-xs text-gray-400 mt-1">Loc: {item.location}</p>}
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
      ) : (
        /* EPA Compliance & Chemical Reporting View */
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-wrap gap-4 items-end justify-between">
            <div className="flex flex-wrap gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Filter Chemical Name</label>
                <input
                  type="text"
                  placeholder="e.g. Bifenthrin"
                  value={chemicalFilter}
                  onChange={(e) => setChemicalFilter(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-blue-500"
                />
              </div>
              {(startDate || endDate || chemicalFilter) && (
                <button
                  onClick={() => { setStartDate(''); setEndDate(''); setChemicalFilter(''); }}
                  className="text-xs text-blue-600 hover:underline mb-2"
                >
                  Clear Filters
                </button>
              )}
            </div>

            <button
              onClick={exportCsv}
              disabled={!epaReport?.records?.length}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm transition"
            >
              <Download size={16} /> Export EPA CSV
            </button>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Field Applications</span>
              <p className="text-3xl font-extrabold text-gray-900 mt-1">{epaReport?.totalApplications || 0}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Regulated Products Active</span>
              <p className="text-3xl font-extrabold text-blue-600 mt-1">{epaReport?.summary?.length || 0}</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">EPA Compliance Status</span>
              <div className="flex items-center gap-1.5 mt-2 text-emerald-700 font-semibold text-sm">
                <ShieldCheck size={18} /> 100% Traceability
              </div>
            </div>
          </div>

          {/* Usage by Chemical Summary Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-4 bg-gray-50 border-b border-gray-200">
              <h3 className="font-bold text-gray-800">Chemical Application Summary by EPA Registration #</h3>
            </div>
            {isEpaLoading ? (
              <div className="p-6 text-gray-500">Generating compliance aggregation...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-100 text-xs font-semibold text-gray-700 uppercase">
                    <tr>
                      <th className="p-3">Chemical Trade Name</th>
                      <th className="p-3">EPA Registration #</th>
                      <th className="p-3">Total Quantity Applied</th>
                      <th className="p-3">Applications Count</th>
                      <th className="p-3">Target Pests Addressed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {epaReport?.summary?.map((row: any, idx: number) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="p-3 font-semibold text-gray-900">{row.chemicalName}</td>
                        <td className="p-3">
                          <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs font-mono font-medium">
                            {row.epaRegistrationNo || 'Pending'}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold text-gray-800">
                          {row.totalQuantity} {row.unit}
                        </td>
                        <td className="p-3 font-semibold">{row.applicationCount}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {row.targetPests?.map((pest: string, pIdx: number) => (
                              <span key={pIdx} className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs">
                                {pest}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {(!epaReport?.summary || epaReport.summary.length === 0) && (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-gray-400">
                          No chemical applications found for the selected filter range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
