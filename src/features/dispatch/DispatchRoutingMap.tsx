import { useEffect, useState } from 'react';

export default function DispatchRoutingMap() {
  const [route, setRoute] = useState(null);

  const handleOptimize = async () => {
    // Scaffold call to /api/v1/routing/optimize
    alert('Calling OSRM Routing Service to optimize sequence...');
  };

  const handleAutoSchedule = async () => {
    try {
      const res = await fetch('/api/v1/dispatch/auto-schedule', { method: 'POST' });
      const schedule = await res.json();
      if (confirm(`Proposed schedule assigns ${schedule.length} jobs. Commit?`)) {
        await fetch('/api/v1/dispatch/commit-schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schedule })
        });
        alert('Schedule committed successfully.');
      }
    } catch (e) {
      alert('Error auto-scheduling jobs.');
    }
  };

  return (
    <div className="p-6 flex flex-col h-full">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Dispatch Routing Map</h1>
        <div className="space-x-4">
          <button 
            onClick={handleAutoSchedule}
            className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700"
          >
            Auto-Schedule Remaining Jobs
          </button>
          <button 
            onClick={handleOptimize}
            className="bg-green-600 text-white px-4 py-2 rounded shadow hover:bg-green-700"
          >
            Optimize Routes (OSRM)
          </button>
        </div>
      </div>
      
      <div className="flex-1 bg-gray-200 rounded shadow flex items-center justify-center min-h-[500px]">
        {/* Placeholder for react-leaflet MapContainer */}
        <p className="text-gray-500">React Leaflet Map renders here with optimized OSRM polyline</p>
      </div>
    </div>
  );
}
