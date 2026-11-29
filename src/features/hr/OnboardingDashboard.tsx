import { useEffect, useState } from 'react';
import { apiFetch } from '../../auth/apiClient';

interface StaffMember {
  id: string;
  email: string;
  role: string;
}

interface OnboardingTask {
  id: string;
  status: string;
  title?: string;
  checklist?: { title?: string };
  documents?: { id: string; documentType?: string }[];
}

export default function OnboardingDashboard() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [documentType, setDocumentType] = useState('drivers_license');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = async (userId: string) => {
    if (!userId) {
      setTasks([]);
      return;
    }
    try {
      const res = await apiFetch(`/api/v1/hr/onboarding/${userId}/tasks`);
      if (!res?.ok) throw new Error('Failed to load onboarding tasks');
      const data = await res.json();
      setTasks(Array.isArray(data) ? data : data?.tasks ?? []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load onboarding tasks');
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/api/v1/hr/staff');
        if (!res?.ok) throw new Error('Failed to load staff directory');
        const list: StaffMember[] = await res.json();
        if (!active) return;
        setStaff(list);
        if (list.length > 0) {
          setSelectedUserId(list[0].id);
          await loadTasks(list[0].id);
        }
      } catch (e: any) {
        if (active) setError(e?.message || 'Failed to load onboarding data');
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleEmployeeChange = async (userId: string) => {
    setSelectedUserId(userId);
    setSelectedTaskId('');
    setError(null);
    await loadTasks(userId);
  };

  const handleUpload = async () => {
    setError(null);
    setStatusMessage(null);
    if (!selectedUserId) {
      setError('Select an employee before uploading a document.');
      return;
    }
    if (!file) {
      setError('Please choose a document file to upload.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);
      formData.append('userId', selectedUserId);
      if (selectedTaskId) formData.append('taskId', selectedTaskId);
      formData.append('documentType', documentType);

      const res = await apiFetch('/api/v1/hr/onboarding/upload', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Document upload failed');
      }
      setFile(null);
      setStatusMessage('Document uploaded successfully.');
      await loadTasks(selectedUserId);
    } catch (e: any) {
      setError(e?.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const currentEmployee = staff.find((s) => s.id === selectedUserId);

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Onboarding Dashboard</h1>

      {statusMessage && (
        <div role="status" className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded text-sm">
          {statusMessage}
        </div>
      )}
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded shadow p-4">
        <h2 className="text-xl font-semibold mb-4">Pending Document Uploads</h2>

        <div className="mb-6 p-4 border rounded space-y-3">
          <h3 className="font-medium">Upload Employee Document</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="text-sm">
              <span className="block text-gray-600 mb-1">Employee</span>
              <select
                aria-label="Employee"
                value={selectedUserId}
                onChange={(e) => void handleEmployeeChange(e.target.value)}
                className="w-full border rounded px-2 py-1.5"
              >
                <option value="">Select employee...</option>
                {staff.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.email} ({emp.role})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm">
              <span className="block text-gray-600 mb-1">Task (optional)</span>
              <select
                aria-label="Onboarding Task"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="w-full border rounded px-2 py-1.5"
              >
                <option value="">General Document</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.checklist?.title || t.title || t.id}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm">
              <span className="block text-gray-600 mb-1">Document Type</span>
              <input
                aria-label="Document Type"
                type="text"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full border rounded px-2 py-1.5"
              />
            </label>
          </div>

          <input
            aria-label="Document File"
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
          <button
            onClick={() => void handleUpload()}
            disabled={uploading}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
        </div>

        {loading ? (
          <p className="text-gray-500 text-sm">Loading onboarding tasks...</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="pb-2">Employee</th>
                <th className="pb-2">Role</th>
                <th className="pb-2">Task</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Documents</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-gray-500 italic">
                    No onboarding tasks found for this employee.
                  </td>
                </tr>
              ) : (
                tasks.map((task) => (
                  <tr key={task.id} className="border-t">
                    <td className="py-2">{currentEmployee?.email || selectedUserId}</td>
                    <td className="py-2">{currentEmployee?.role || 'Staff'}</td>
                    <td className="py-2">{task.checklist?.title || task.title || 'Onboarding Task'}</td>
                    <td className="py-2">
                      <span
                        className={
                          task.status === 'completed'
                            ? 'text-emerald-600 font-medium capitalize'
                            : 'text-yellow-600 font-medium capitalize'
                        }
                      >
                        {task.status}
                      </span>
                    </td>
                    <td className="py-2 text-sm">
                      {task.documents && task.documents.length > 0 ? (
                        task.documents.map((doc) => (
                          <a
                            key={doc.id}
                            href={`/api/v1/hr/documents/${doc.id}/download`}
                            className="text-blue-600 hover:underline mr-2"
                          >
                            {doc.documentType || 'Download'}
                          </a>
                        ))
                      ) : (
                        <span className="text-gray-400">None</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
