import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Users, Mail, MapPin } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function CustomerDirectory() {
  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => (await axios.get(`${API_BASE}/customers`)).data
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading customers...</div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-teal-100 text-teal-700 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
            <p className="text-gray-500 text-sm">Manage accounts and communication history.</p>
          </div>
        </div>
        <div>
          <Link to="/customers/churn-risk" className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg text-sm font-medium border border-red-200 transition-colors">
            View Churn Risks
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        {customers.map((c: any) => (
          <Link to={`/customers/${c.id}`} key={c.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow flex justify-between items-center group">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-blue-600 group-hover:text-blue-800">{c.name}</h3>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1"><Mail size={14} /> {c.user?.email}</span>
                <span className="flex items-center gap-1"><MapPin size={14} /> {c.properties.length} Properties</span>
              </div>
            </div>
            <div>
              <span className="bg-teal-50 text-teal-700 px-3 py-1 rounded-lg text-sm font-medium border border-teal-100">
                View 360 Profile &rarr;
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
