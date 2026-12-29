import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import { Clock, MapPin, User } from 'lucide-react';
import {useJobPage,JobPageControls} from '../jobs/useJobPage';

const API_BASE = '/api/v1';

export default function DispatchBoard() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleTechUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['technicians'] });
    };
    window.addEventListener('tech_updated', handleTechUpdated as EventListener);
    return () => window.removeEventListener('tech_updated', handleTechUpdated as EventListener);
  }, [queryClient]);

  const page=useJobPage('dispatch',{active_only:true});
  const jobs=page.jobs;

  const { data: technicians = [] } = useQuery({
    queryKey: ['technicians'],
    queryFn: async () => (await axios.get(`${API_BASE}/technicians`)).data
  });

  const updateJobMutation = useMutation({
    mutationFn: async ({ jobId, technicianId, status }: any) => {
      return axios.patch(`${API_BASE}/jobs/${jobId}`, { technicianId, status });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jobs'] })
  });

  const handleDragStart = (e: React.DragEvent, jobId: string) => {
    e.dataTransfer.setData('jobId', jobId);
  };

  const handleDrop = (e: React.DragEvent, targetTechId: string | null) => {
    e.preventDefault();
    const jobId = e.dataTransfer.getData('jobId');
    if (!jobId) return;

    // Determine status: if dropped in Unassigned (null), it's draft. If tech, scheduled.
    const status = targetTechId ? 'scheduled' : 'draft';
    updateJobMutation.mutate({ jobId, technicianId: targetTechId, status });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Group jobs by technician
  const unassignedJobs = jobs.filter((j: any) => !j.technicianId);
  
  return (
    <><JobPageControls result={page}/><p className="text-sm">Showing active jobs on this page.</p><div className="flex h-[calc(100vh-8rem)] gap-4 overflow-x-auto pb-4">
      
      {/* Unassigned Column */}
      <div 
        className="min-w-[320px] bg-gray-100 rounded-xl flex flex-col"
        onDrop={(e) => handleDrop(e, null)}
        onDragOver={handleDragOver}
      >
        <div className="p-4 border-b border-gray-200 bg-gray-50 rounded-t-xl font-bold text-gray-700 flex justify-between shadow-sm">
          <span>Unassigned</span>
          <span className="bg-gray-200 text-gray-700 px-2 py-0.5 rounded text-sm">{unassignedJobs.length}</span>
        </div>
        <div className="p-3 flex-1 overflow-y-auto space-y-3">
          {unassignedJobs.map((job: any) => (
            <JobCard key={job.id} job={job} onDragStart={handleDragStart} />
          ))}
        </div>
      </div>

      {/* Technician Columns */}
      {technicians.map((tech: any) => {
        const techJobs = jobs.filter((j: any) => j.technicianId === tech.id);
        
        return (
          <div 
            key={tech.id} 
            className="min-w-[320px] bg-blue-50/50 rounded-xl flex flex-col border border-blue-100"
            onDrop={(e) => handleDrop(e, tech.id)}
            onDragOver={handleDragOver}
          >
            <div className="p-4 border-b border-blue-100 bg-white rounded-t-xl font-bold text-blue-900 flex justify-between items-center shadow-sm">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                  <User size={16} />
                </div>
                <span>{tech.user.email.split('@')[0]}</span>
              </div>
              <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-sm">{techJobs.length}</span>
            </div>
            <div className="p-3 flex-1 overflow-y-auto space-y-3">
              {techJobs.map((job: any) => (
                <JobCard key={job.id} job={job} onDragStart={handleDragStart} />
              ))}
            </div>
          </div>
        );
      })}

    </div></>
  );
}

function JobCard({ job, onDragStart }: { job: any, onDragStart: any }) {
  return (
    <div 
      draggable={job.purpose !== 'return_visit'}
      onDragStart={(e) => onDragStart(e, job.id)}
      className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
    >
      <div className="flex justify-between items-start mb-2">
        <span className="font-semibold text-gray-900">{job.customer?.name || 'Unknown Client'}</span>
        <StatusBadge status={job.status} />
        {job.purpose === 'return_visit' && <span className="text-xs font-semibold text-purple-700">Return visit · {(job.billingDisposition || job.billing_disposition || '').replace('_', ' ')}</span>}
        {job.purpose === 'return_visit' && <a href={`/callbacks?job_id=${job.id}`} className="underline text-blue-700">Manage return visit</a>}
      </div>
      <div className="space-y-1.5 text-sm text-gray-500">
        <div className="flex items-center gap-1.5">
          <MapPin size={14} />
          <span className="truncate">{job.property?.address || 'No Address'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock size={14} />
          <span>{job.scheduledStart ? new Date(job.scheduledStart).toLocaleString() : 'Unscheduled'}</span>
        </div>
        {job.customerNotes && <p className="text-gray-700 whitespace-pre-wrap break-words">Customer note: {job.customerNotes}</p>}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700',
    scheduled: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-amber-100 text-amber-700',
    completed: 'bg-green-100 text-green-700'
  };
  return (
    <span className={`text-xs px-2 py-1 rounded-full uppercase tracking-wider font-medium ${colors[status] || colors.draft}`}>
      {status.replace('_', ' ')}
    </span>
  );
}
