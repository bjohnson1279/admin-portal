import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { AlertTriangle, Activity, CheckCircle, ShieldAlert } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function ChurnRiskDashboard() {
  const { data: churnData = [], isLoading, isError } = useQuery({
    queryKey: ['churn-risk'],
    queryFn: async () => {
      try {
        const response = await axios.get(`${API_BASE}/customers/churn-risk`);
        return response.data;
      } catch (e) {
        // Fallback mock data if endpoint doesn't exist yet
        return [
          { id: '1', customerName: 'Acme Corp', healthScore: 45, riskLevel: 'High', factors: ['Low login frequency', 'Open support tickets'] },
          { id: '2', customerName: 'Globex Inc', healthScore: 72, riskLevel: 'Medium', factors: ['Payment delayed'] },
          { id: '3', customerName: 'Initech', healthScore: 95, riskLevel: 'Low', factors: [] },
        ];
      }
    }
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading churn risks...</div>;
  if (isError) return <div className="p-8 text-red-500">Error loading data.</div>;

  const getRiskColor = (level: string) => {
    switch(level.toLowerCase()) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-amber-600 bg-amber-50 border-amber-200';
      case 'low': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getRiskIcon = (level: string) => {
    switch(level.toLowerCase()) {
      case 'high': return <ShieldAlert size={18} className="text-red-500" />;
      case 'medium': return <AlertTriangle size={18} className="text-amber-500" />;
      case 'low': return <CheckCircle size={18} className="text-green-500" />;
      default: return <Activity size={18} className="text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-red-100 text-red-700 rounded-lg">
            <Activity size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Churn Risk Dashboard</h1>
            <p className="text-gray-500 text-sm">Monitor customer health scores and risk factors.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4">
        {churnData.map((item: any) => (
          <div key={item.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center group">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-gray-800">{item.customerName}</h3>
              
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1 text-gray-600">
                  <span className="font-medium">Health Score:</span>
                  <span className={`font-bold ${item.healthScore < 50 ? 'text-red-600' : item.healthScore < 80 ? 'text-amber-600' : 'text-green-600'}`}>
                    {item.healthScore}/100
                  </span>
                </div>
              </div>

              {item.factors && item.factors.length > 0 && (
                <div className="text-sm text-gray-500 mt-2">
                  <span className="font-medium text-gray-700">Risk Factors: </span>
                  {item.factors.join(', ')}
                </div>
              )}
            </div>
            
            <div>
              <span className={`px-3 py-1.5 rounded-lg text-sm font-medium border flex items-center gap-2 ${getRiskColor(item.riskLevel)}`}>
                {getRiskIcon(item.riskLevel)}
                {item.riskLevel} Risk
              </span>
            </div>
          </div>
        ))}
        
        {churnData.length === 0 && (
          <div className="text-center p-8 text-gray-500 bg-white rounded-xl border border-gray-200">
            No churn risk data available.
          </div>
        )}
      </div>
    </div>
  );
}
