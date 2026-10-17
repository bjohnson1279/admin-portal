import {useState} from 'react';
import {useJobPage,JobPageControls} from './useJobPage';


export default function JobBoard() {
  const [status,setStatus]=useState('');
  const result=useJobPage('board',status?{status}:{});
  const {jobs,isLoading}=result;

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Dispatch Board</h2>
        <button className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700">
          + New Job
        </button>
      </div>

      <label>Job status <select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{['draft','scheduled','in_progress','completed','invoiced','cancelled'].map(s=><option key={s} value={s}>{s.replace('_',' ')}</option>)}</select></label>
      <JobPageControls result={result}/>
      {isLoading ? (
        <p>Loading jobs...</p>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="p-4 font-medium text-gray-500">Status</th>
                <th className="p-4 font-medium text-gray-500">Customer</th>
                <th className="p-4 font-medium text-gray-500">Address</th>
                <th className="p-4 font-medium text-gray-500">Scheduled</th>
              </tr>
            </thead>
            <tbody>
              {jobs?.map((job: any) => (
                <tr key={job.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <td className="p-4">
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full uppercase">
                      {job.status}
                    </span>
                  </td>
                  <td className="p-4">{job.customer?.name || 'Unknown'}</td>
                  <td className="p-4">{job.property?.address || 'No Address'}</td>
                  <td className="p-4">{job.scheduledStart ? new Date(job.scheduledStart).toLocaleDateString() : 'Unscheduled'}</td>
                </tr>
              ))}
              {(!jobs || jobs.length === 0) && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-gray-500">No jobs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
