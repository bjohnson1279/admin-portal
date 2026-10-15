import { useQuery } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import { Clock, MapPin, Truck, CheckCircle2 } from 'lucide-react';

const API_BASE = '/api/v1';

export default function TimeTracker() {
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['jobs'],
    queryFn: async () => {
      const token = sessionStorage.getItem('crm_access_token') || '';
      return (await axios.get(`${API_BASE}/jobs`, { headers: { Authorization: `Bearer ${token}` } })).data;
    }
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ['technicians'],
    queryFn: async () => {
      const token = sessionStorage.getItem('crm_access_token') || '';
      return (await axios.get(`${API_BASE}/technicians`, { headers: { Authorization: `Bearer ${token}` } })).data;
    }
  });

  if (isLoading) return <div className="p-8">Loading time tracker...</div>;

  const activeJobs = jobs.filter((j: any) => ['scheduled', 'in_progress'].includes(j.status));

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-3xl font-bold text-gray-800">Technician Time Tracker</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {technicians.map((tech: any) => {
          const techJob = activeJobs.find((j: any) => j.technicianId === tech.id);
          const isOnSite = techJob?.status === 'in_progress';
          const isDriving = techJob?.status === 'scheduled' && new Date() < new Date(techJob.scheduledStart);
          
          return (
            <div key={tech.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-bold text-gray-900">{tech.user.email.split('@')[0]}</span>
                <StatusIcon isOnSite={isOnSite} isDriving={isDriving} techJob={techJob} />
              </div>
              
              {techJob ? (
                <div className="text-sm text-gray-600 space-y-2">
                  <div className="flex items-center gap-2">
                    <MapPin size={16} />
                    <span>{techJob.property?.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={16} />
                    <span>
                      {isOnSite 
                        ? `Arrived at ${new Date(techJob.actualArrival).toLocaleTimeString()}`
                        : `Scheduled at ${new Date(techJob.scheduledStart).toLocaleTimeString()}`
                      }
                    </span>
                  </div>
                  
                  <div className="pt-2">
                    {!isOnSite ? (
                      <button 
                        onClick={async () => {
                          const token = sessionStorage.getItem('crm_access_token') || '';
                          try {
                            await axios.post(`${API_BASE}/jobs/${techJob.id}/clock-in`, {}, {
                              headers: { Authorization: `Bearer ${token}` }
                            });
                            // ideally would invalidate queries here
                            alert('Clocked In Successfully');
                          } catch (e) {
                            console.error(e);
                          }
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 w-full transition-colors"
                      >
                        Clock In
                      </button>
                    ) : (
                      <button 
                        onClick={async () => {
                          const token = sessionStorage.getItem('crm_access_token') || '';
                          try {
                            await axios.post(`${API_BASE}/jobs/${techJob.id}/clock-out`, {}, {
                              headers: { Authorization: `Bearer ${token}` }
                            });
                            alert('Clocked Out Successfully');
                          } catch (e) {
                            console.error(e);
                          }
                        }}
                        className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 w-full transition-colors"
                      >
                        Clock Out
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-gray-400 italic">No active jobs currently</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusIcon({ isOnSite, techJob }: any) {
  if (!techJob) return <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">Available</span>;
  if (isOnSite) {
    return (
      <span className="flex items-center gap-1 text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full font-medium">
        <CheckCircle2 size={14} /> On Site
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full font-medium">
      <Truck size={14} /> En Route
    </span>
  );
}
