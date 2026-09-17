import { useState, useEffect } from 'react';

export default function OnboardingDashboard() {
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    // In a real app, this would fetch from /api/v1/hr/onboarding/:id/tasks
    // For now, it's just scaffolding the UI
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Onboarding Dashboard</h1>
      <div className="bg-white rounded shadow p-4">
        <h2 className="text-xl font-semibold mb-4">Pending Document Uploads</h2>
        
        {/* Document Upload Form Simulation */}
        <div className="mb-6 p-4 border rounded">
          <h3 className="font-medium mb-2">Upload Employee Document</h3>
          <input type="file" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
          <button className="mt-3 bg-blue-600 text-white px-4 py-2 rounded">Upload Document</button>
        </div>

        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="pb-2">Employee</th>
              <th className="pb-2">Role</th>
              <th className="pb-2">Task</th>
              <th className="pb-2">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-2">John Doe</td>
              <td className="py-2">Technician</td>
              <td className="py-2">Upload Driver's License</td>
              <td className="py-2"><span className="text-yellow-600 font-medium">Pending</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
