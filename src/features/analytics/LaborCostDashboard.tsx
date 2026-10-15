import { apiFetch } from '../../auth/apiClient';
import React, { useEffect, useState } from 'react';

interface LaborCost {
  technician: string;
  totalOnSiteMinutes: number;
  totalDriveMinutes: number;
  jobsCount: number;
}

export const LaborCostDashboard: React.FC = () => {
  const [data, setData] = useState<LaborCost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/analytics/labor-costs')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch labor costs');
        return res.json();
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-4">Loading labor costs...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error}</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Labor Cost & Efficiency Analytics</h1>

      {data.length === 0 ? (
        <div className="bg-white p-8 text-center rounded-lg shadow-sm border border-gray-200">
          <p className="text-gray-500">No completed jobs with time tracking data available yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map((item, idx) => (
            <div key={idx} className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
              <h3 className="font-semibold text-lg text-gray-800 mb-4">{item.technician}</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center border-b pb-2">
                  <span className="text-gray-600">Total Jobs</span>
                  <span className="font-medium">{item.jobsCount}</span>
                </div>
                <div className="flex justify-between items-center border-b pb-2">
                  <span className="text-gray-600">On-Site Time</span>
                  <span className="font-medium text-blue-600">{Math.round(item.totalOnSiteMinutes / 60 * 10) / 10} hrs</span>
                </div>
                <div className="flex justify-between items-center pb-2">
                  <span className="text-gray-600">Drive Time</span>
                  <span className="font-medium text-amber-600">{Math.round(item.totalDriveMinutes / 60 * 10) / 10} hrs</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
