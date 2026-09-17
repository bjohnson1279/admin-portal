import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Map, Navigation, AlertTriangle, Crosshair } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

export default function LiveMap() {
  const queryClient = useQueryClient();
  const [emergencyPropertyId, setEmergencyPropertyId] = useState('');
  
  const { data: technicians = [] } = useQuery({
    queryKey: ['technicians_location'],
    queryFn: async () => (await axios.get(`${API_BASE}/technicians`)).data,
    refetchInterval: 10000 // Poll every 10s
  });

  const emergencyMutation = useMutation({
    mutationFn: async () => {
      // Need a dummy job id for the emergency to replace/schedule
      return axios.post(`${API_BASE}/dispatch/emergency`, {
        propertyId: emergencyPropertyId,
        jobId: 'cl_emergency_job_id_123' // Fallback for demo
      });
    },
    onSuccess: (res) => {
      alert(`Success: ${res.data.message}`);
      setEmergencyPropertyId('');
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (err: any) => {
      alert(`Error: ${err.response?.data?.error || err.message}`);
    }
  });

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-6">
      
      {/* Map View Area */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative flex flex-col">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <h2 className="font-bold text-gray-800 flex items-center gap-2">
            <Map className="text-blue-500" size={20} />
            Live Technician Map
          </h2>
          <span className="text-xs font-medium bg-green-100 text-green-700 px-2 py-1 rounded-full flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            LIVE
          </span>
        </div>

        <div className="flex-1 bg-slate-100 relative flex items-center justify-center p-8">
          {/* Abstract Map Representation */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:20px_20px]"></div>
          
          <div className="relative z-10 w-full h-full border-2 border-dashed border-gray-300 rounded-2xl flex flex-col items-center justify-center text-gray-500 gap-4">
            <Crosshair size={48} className="opacity-20" />
            <p>Interactive Map Component (e.g. Mapbox / Google Maps) integrates here.</p>
            
            <div className="flex gap-4 flex-wrap justify-center mt-4">
              {technicians.filter((t: any) => t.currentLocationLat).map((tech: any) => (
                <div key={tech.id} className="bg-white px-4 py-2 rounded-full shadow-md text-sm font-bold text-blue-900 border border-blue-100 flex items-center gap-2 animate-bounce">
                  <Navigation size={14} className="text-blue-500" />
                  {tech.user.firstName}
                  <span className="text-xs font-normal text-gray-400">({tech.currentLocationLat.toFixed(2)}, {tech.currentLocationLng.toFixed(2)})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dispatch Panel */}
      <div className="w-80 flex flex-col gap-4">
        
        <div className="bg-white rounded-xl shadow-sm border border-red-200 overflow-hidden">
          <div className="p-4 bg-red-50 border-b border-red-100">
            <h3 className="font-bold text-red-800 flex items-center gap-2">
              <AlertTriangle size={18} className="text-red-500" />
              Emergency Triage
            </h3>
            <p className="text-xs text-red-600 mt-1">Instantly reroute the nearest technician to a high-priority incident.</p>
          </div>
          <div className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Property ID</label>
              <input 
                type="text"
                placeholder="Enter Property ID..."
                value={emergencyPropertyId}
                onChange={e => setEmergencyPropertyId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <button 
              onClick={() => emergencyMutation.mutate()}
              disabled={emergencyMutation.isPending || !emergencyPropertyId}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {emergencyMutation.isPending ? 'Finding Tech...' : 'Dispatch Nearest Tech'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex-1">
          <h3 className="font-bold text-gray-800 border-b pb-2 mb-3">Active Technicians</h3>
          <ul className="space-y-3">
            {technicians.map((tech: any) => (
              <li key={tech.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${tech.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <span className="font-medium text-gray-700">{tech.user.firstName} {tech.user.lastName}</span>
                </div>
                {tech.currentLocationLat ? (
                  <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded">En Route</span>
                ) : (
                  <span className="text-xs text-gray-400">No Signal</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        
      </div>
    </div>
  );
}
