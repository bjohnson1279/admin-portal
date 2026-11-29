import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { apiFetch } from '../../auth/apiClient';

interface RouteStop {
  id: string;
  label: string;
  lat: number;
  lng: number;
  status?: string;
}

interface OptimizationSummary {
  distanceKm: number;
  durationMin: number;
  stopCount: number;
}

export default function DispatchRoutingMap() {
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [optimizing, setOptimizing] = useState(false);
  const [summary, setSummary] = useState<OptimizationSummary | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStops = async () => {
    try {
      const res = await apiFetch('/api/v1/jobs?limit=25');
      if (!res?.ok) return;
      const body = await res.json();
      const items = Array.isArray(body) ? body : body?.items ?? body?.jobs ?? [];
      const parsed: RouteStop[] = items
        .map((j: any) => {
          const lat = Number(j.property?.lat ?? j.property?.latitude ?? j.lat);
          const lng = Number(j.property?.lng ?? j.property?.longitude ?? j.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          return {
            id: String(j.id),
            label: j.property?.address || j.customer?.name || `Job ${j.id}`,
            lat,
            lng,
            status: j.status,
          };
        })
        .filter(Boolean) as RouteStop[];
      setStops(parsed);
    } catch {
      // Keep empty stops if API is unavailable
    }
  };

  useEffect(() => {
    void loadStops();
  }, []);

  const handleOptimize = async () => {
    setError(null);
    setStatusMessage(null);
    if (stops.length < 2) {
      setError('At least 2 geocoded job stops are required to optimize a route.');
      return;
    }
    setOptimizing(true);
    try {
      const coordinates = stops.map((s) => [s.lng, s.lat]);
      const res = await apiFetch('/api/v1/routing/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coordinates }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `OSRM optimization failed (${res.status})`);
      }
      const data = await res.json();
      if (Array.isArray(data.sequence) && data.sequence.length === stops.length) {
        const reordered = data.sequence
          .map((wp: any) => stops[wp.waypoint_index ?? wp.index])
          .filter(Boolean);
        if (reordered.length === stops.length) setStops(reordered);
      }
      const distanceKm = Number(((data.distance || 0) / 1000).toFixed(1));
      const durationMin = Math.round((data.duration || 0) / 60);
      setSummary({ distanceKm, durationMin, stopCount: stops.length });
      setStatusMessage(`Optimized ${stops.length} stops (${distanceKm} km, ~${durationMin} min).`);
    } catch (e: any) {
      setError(e?.message || 'Error optimizing route.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleAutoSchedule = async () => {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiFetch('/api/v1/dispatch/auto-schedule', { method: 'POST' });
      const schedule = await res.json();
      if (confirm(`Proposed schedule assigns ${schedule.length} jobs. Commit?`)) {
        await apiFetch('/api/v1/dispatch/commit-schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schedule }),
        });
        setStatusMessage(`Committed schedule for ${schedule.length} jobs.`);
        await loadStops();
      }
    } catch {
      setError('Error auto-scheduling jobs.');
    }
  };

  const polylinePositions: [number, number][] = stops.map((s) => [s.lat, s.lng]);
  const center: [number, number] = polylinePositions[0] || [39.7392, -104.9903];

  return (
    <div className="p-6 flex flex-col h-full space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Dispatch Routing Map</h1>
          {summary && (
            <p className="text-sm text-gray-600">
              Optimized Route: {summary.stopCount} stops &middot; {summary.distanceKm} km &middot; {summary.durationMin} min
            </p>
          )}
        </div>
        <div className="space-x-4">
          <button
            onClick={handleAutoSchedule}
            className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700"
          >
            Auto-Schedule Remaining Jobs
          </button>
          <button
            onClick={handleOptimize}
            disabled={optimizing}
            className="bg-green-600 text-white px-4 py-2 rounded shadow hover:bg-green-700 disabled:opacity-50"
          >
            {optimizing ? 'Optimizing...' : 'Optimize Routes (OSRM)'}
          </button>
        </div>
      </div>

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

      <div className="flex-1 bg-white rounded shadow border border-gray-200 min-h-[500px] overflow-hidden">
        {stops.length === 0 ? (
          <div className="h-[500px] flex items-center justify-center text-gray-500">
            No geocoded stops loaded yet. Schedule jobs with property coordinates to visualize and optimize routes.
          </div>
        ) : (
          <div className="h-[500px] w-full">
            <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />
              {polylinePositions.length >= 2 && <Polyline positions={polylinePositions} color="#2563eb" />}
              {stops.map((stop, idx) => (
                <Marker key={stop.id} position={[stop.lat, stop.lng]}>
                  <Popup>
                    <strong>Stop #{idx + 1}:</strong> {stop.label}
                    {stop.status ? ` (${stop.status})` : ''}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </div>
    </div>
  );
}
