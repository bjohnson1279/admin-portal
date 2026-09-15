import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Users, Award, DollarSign, AlertCircle } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function StaffDirectory() {
  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: async () => (await axios.get(`${API_BASE}/hr/staff`)).data
  });

  if (isLoading) return <div className="p-8 text-center text-gray-500">Loading staff directory...</div>;

  const totalCommissions = (commissions: any[]) => {
    return commissions.reduce((sum, c) => sum + parseFloat(c.amount), 0).toFixed(2);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 text-indigo-700 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">HR & Staff Directory</h1>
            <p className="text-gray-500 text-sm">Manage employees, payroll, and training certifications.</p>
          </div>
        </div>
        <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors">
          + Add Employee
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {staff.map((employee: any) => (
          <div key={employee.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-start">
              <div>
                <h3 className="font-bold text-lg text-gray-900">{employee.email.split('@')[0]}</h3>
                <span className="inline-block mt-1 px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs rounded-full font-medium tracking-wide">
                  {employee.role.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Award size={14} /> Certifications ({employee.certifications.length})
                </h4>
                {employee.certifications.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No certifications on file.</p>
                ) : (
                  <ul className="space-y-2">
                    {employee.certifications.map((cert: any) => (
                      <li key={cert.id} className="text-sm flex justify-between items-center bg-gray-50 px-3 py-2 rounded-md border border-gray-100">
                        <span className="font-medium text-gray-700">{cert.course?.title || 'Unknown Course'}</span>
                        {cert.expiresAt && new Date(cert.expiresAt) < new Date() ? (
                          <span className="text-red-500 flex items-center gap-1 text-xs font-bold" title="Expired">
                            <AlertCircle size={14} /> Expired
                          </span>
                        ) : (
                          <span className="text-green-600 text-xs font-bold">Active</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {employee.role === 'DOOR_TO_DOOR_SALES' && (
                <div className="pt-4 border-t border-gray-100">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <DollarSign size={14} /> Payroll & Commissions
                  </h4>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-600">YTD Commissions:</span>
                    <span className="font-bold text-green-700">${totalCommissions(employee.commissions)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
