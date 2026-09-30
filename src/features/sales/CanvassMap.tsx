import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, Polygon, Tooltip, CircleMarker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { 
  Map, 
  ShieldAlert, 
  Plus, 
  Trash2, 
  Check, 
  X, 
  BarChart2, 
  Layers, 
  Target, 
  UserCheck, 
  AlertTriangle,
  Flame
} from 'lucide-react';



// Fix for default marker icon in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Do-Not-Knock Marker Icon
const dnkIcon = L.divIcon({
  className: 'custom-dnk-marker',
  html: `<div style="background-color: #ef4444; color: white; border-radius: 9999px; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2); border: 2px solid white; font-weight: bold; font-size: 14px;">⛔</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

const API_BASE = 'http://localhost:8002/api/v1';

interface Territory {
  id: string;
  name: string;
  assignedRepId?: string;
  assignedRep?: { id: string; name?: string; email: string };
  quotaTarget: number;
  color: string;
  coordinates: [number, number][];
}

interface DoNotKnockRecord {
  id: string;
  address: string;
  lat: number;
  lng: number;
  reason: string;
  notes?: string;
  expiresAt?: string;
}

interface TerritoryAnalytics {
  territoryId: string;
  territoryName: string;
  totalDoorsKnocked: number;
  dealsClosed: number;
  quotaTarget: number;
  quotaAttainmentPercent: number;
  leadsPitched: number;
  notHomeCount: number;
  notInterestedCount: number;
  doNotKnockCount: number;
  penetrationRate: number;
}

interface PestRiskHeatmapPoint {
  propertyId: string;
  address: string;
  lat: number;
  lng: number;
  overallRiskScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  primaryTargetPest: string;
  resurgenceProbability: number;
  daysToProjectedResurgence: number;
  recommendedTreatment: string;
  upsellRecommendation?: string;
}

function MapDrawingController({ 
  isDrawing, 
  onAddPoint 
}: { 
  isDrawing: boolean; 
  onAddPoint: (point: [number, number]) => void 
}) {
  useMapEvents({
    click(e) {
      if (isDrawing) {
        onAddPoint([e.latlng.lat, e.latlng.lng]);
      }
    },
  });
  return null;
}

export default function CanvassMap() {
  const queryClient = useQueryClient();
  const [selectedTerritory, setSelectedTerritory] = useState<Territory | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [showTerritoryModal, setShowTerritoryModal] = useState(false);
  const [showDnkModal, setShowDnkModal] = useState(false);

  // New Territory Form State
  const [newTerritoryName, setNewTerritoryName] = useState('');
  const [newQuotaTarget, setNewQuotaTarget] = useState(20);
  const [newColor, setNewColor] = useState('#3b82f6');
  const [newRepEmail, setNewRepEmail] = useState('');

  // New DNK Form State
  const [dnkAddress, setDnkAddress] = useState('');
  const [dnkLat, setDnkLat] = useState('39.7817');
  const [dnkLng, setDnkLng] = useState('-89.6501');
  const [dnkReason, setDnkReason] = useState('REQUESTED_NO_SOLICITATION');
  const [dnkNotes, setDnkNotes] = useState('');

  // Layer Toggles
  const [showPins, setShowPins] = useState(true);
  const [showTerritories, setShowTerritories] = useState(true);
  const [showDnk, setShowDnk] = useState(true);
  const [showPestRisk, setShowPestRisk] = useState(true);

  // 1. Canvass Pins Query
  const { data: pins = [], isLoading: pinsLoading } = useQuery({
    queryKey: ['canvass_pins'],
    queryFn: async () => (await axios.get(`${API_BASE}/sales/pins`)).data
  });

  // 2. Territories Query
  const { data: territories = [], isLoading: territoriesLoading } = useQuery<Territory[]>({
    queryKey: ['sales_territories'],
    queryFn: async () => (await axios.get(`${API_BASE}/sales/territories`)).data
  });

  // 3. Do-Not-Knock Records Query
  const { data: dnkRecords = [], isLoading: dnkLoading } = useQuery<DoNotKnockRecord[]>({
    queryKey: ['do_not_knock_records'],
    queryFn: async () => (await axios.get(`${API_BASE}/sales/territories/compliance/do-not-knock`)).data
  });

  // 4. Territory Analytics Query
  const { data: analytics, isLoading: analyticsLoading } = useQuery<TerritoryAnalytics>({
    queryKey: ['territory_analytics', selectedTerritory?.id],
    queryFn: async () => (await axios.get(`${API_BASE}/sales/territories/${selectedTerritory!.id}/analytics`)).data,
    enabled: !!selectedTerritory?.id
  });

  // 5. Pest Risk Heatmap Query
  const { data: pestRiskHeatmap = [], isLoading: pestRiskLoading } = useQuery<PestRiskHeatmapPoint[]>({
    queryKey: ['pest_risk_heatmap'],
    queryFn: async () => {
      try {
        return (await axios.get(`${API_BASE}/analytics/pest-risk/heatmap`)).data;
      } catch (e) {
        return [
          {
            propertyId: 'mock-1',
            address: '1042 Oak Ridge Blvd',
            lat: 39.7825,
            lng: -89.6520,
            overallRiskScore: 84,
            riskLevel: 'HIGH',
            primaryTargetPest: 'Subterranean Termites',
            resurgenceProbability: 78.9,
            daysToProjectedResurgence: 9,
            recommendedTreatment: 'Immediate Exterior Perimeter Barrier Re-Application (Bifenthrin 0.06%)',
            upsellRecommendation: 'Annual Termite Bait Station Monitoring & Sub-Slab Moisture Barrier'
          },
          {
            propertyId: 'mock-2',
            address: '891 Elmhurst Ave',
            lat: 39.7795,
            lng: -89.6480,
            overallRiskScore: 42,
            riskLevel: 'MEDIUM',
            primaryTargetPest: 'Carpenter Ants',
            resurgenceProbability: 39.5,
            daysToProjectedResurgence: 32,
            recommendedTreatment: 'Routine preventative perimeter booster within 30 days',
            upsellRecommendation: 'Quarterly Interior/Exterior Pest Defense Bundle'
          }
        ];
      }
    }
  });


  // Create Territory Mutation
  const createTerritoryMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await axios.post(`${API_BASE}/sales/territories`, payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales_territories'] });
      setShowTerritoryModal(false);
      setIsDrawing(false);
      setDraftPoints([]);
      setNewTerritoryName('');
    }
  });

  // Create DNK Mutation
  const createDnkMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await axios.post(`${API_BASE}/sales/territories/compliance/do-not-knock`, payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['do_not_knock_records'] });
      setShowDnkModal(false);
      setDnkAddress('');
      setDnkNotes('');
    }
  });

  // Delete DNK Mutation
  const deleteDnkMutation = useMutation({
    mutationFn: async (id: string) => {
      return (await axios.delete(`${API_BASE}/sales/territories/compliance/do-not-knock/${id}`)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['do_not_knock_records'] });
    }
  });

  // Delete Territory Mutation
  const deleteTerritoryMutation = useMutation({
    mutationFn: async (id: string) => {
      return (await axios.delete(`${API_BASE}/sales/territories/${id}`)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales_territories'] });
      if (selectedTerritory?.id) {
        setSelectedTerritory(null);
      }
    }
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SOLD': return 'text-green-600 bg-green-100';
      case 'NOT_HOME': return 'text-gray-600 bg-gray-100';
      case 'NOT_INTERESTED': return 'text-red-600 bg-red-100';
      case 'PITCHED': return 'text-blue-600 bg-blue-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const handleSaveDraftTerritory = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPoints.length < 3) {
      alert('A territory polygon requires at least 3 boundary vertices.');
      return;
    }
    createTerritoryMutation.mutate({
      name: newTerritoryName,
      quotaTarget: Number(newQuotaTarget),
      color: newColor,
      coordinates: draftPoints,
      assignedRepEmail: newRepEmail || undefined
    });
  };

  const handleSaveDnk = (e: React.FormEvent) => {
    e.preventDefault();
    createDnkMutation.mutate({
      address: dnkAddress,
      lat: parseFloat(dnkLat),
      lng: parseFloat(dnkLng),
      reason: dnkReason,
      notes: dnkNotes || undefined
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative">
      {/* Top Header Bar */}
      <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-wrap justify-between items-center z-10 gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
            <Map size={22} />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 leading-tight">Sales Territory & Canvass Management</h2>
            <p className="text-xs text-gray-500">Draw boundaries, assign rep quotas, and monitor Do-Not-Knock compliance</p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Layer toggles */}
          <div className="flex bg-white rounded-lg border border-gray-200 p-1 text-xs font-medium text-gray-600 shadow-sm">
            <button
              onClick={() => setShowTerritories(!showTerritories)}
              className={`px-2.5 py-1 rounded transition-colors ${showTerritories ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-gray-100'}`}
              title="Toggle Territories Layer"
            >
              Territories ({territories.length})
            </button>
            <button
              onClick={() => setShowPins(!showPins)}
              className={`px-2.5 py-1 rounded transition-colors ${showPins ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-gray-100'}`}
              title="Toggle Canvass Pins"
            >
              Pins ({pins.length})
            </button>
            <button
              onClick={() => setShowDnk(!showDnk)}
              className={`px-2.5 py-1 rounded transition-colors ${showDnk ? 'bg-red-50 text-red-700 font-semibold' : 'hover:bg-gray-100'}`}
              title="Toggle Do Not Knock"
            >
              DNK ({dnkRecords.length})
            </button>
            <button
              onClick={() => setShowPestRisk(!showPestRisk)}
              className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${showPestRisk ? 'bg-amber-50 text-amber-800 font-semibold' : 'hover:bg-gray-100'}`}
              title="Toggle AI Pest Risk Heatmap"
            >
              <Flame size={12} className={showPestRisk ? 'text-amber-600' : 'text-gray-400'} />
              Pest Risk ({pestRiskHeatmap.length})
            </button>
          </div>


          {/* Draw Territory Button */}
          {!isDrawing ? (
            <button
              onClick={() => {
                setIsDrawing(true);
                setDraftPoints([]);
                setSelectedTerritory(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus size={15} />
              Draw Territory
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
              <span className="text-xs text-amber-800 font-medium animate-pulse">
                Click map to draw ({draftPoints.length} pts)
              </span>
              <button
                disabled={draftPoints.length < 3}
                onClick={() => setShowTerritoryModal(true)}
                className="px-2.5 py-1 bg-green-600 disabled:opacity-50 hover:bg-green-700 text-white rounded text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check size={14} /> Finish
              </button>
              <button
                onClick={() => {
                  setIsDrawing(false);
                  setDraftPoints([]);
                }}
                className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs inline-flex items-center gap-1"
              >
                <X size={14} /> Cancel
              </button>
            </div>
          )}

          {/* Add DNK Record Button */}
          <button
            onClick={() => setShowDnkModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <ShieldAlert size={15} />
            + Do Not Knock
          </button>
        </div>
      </div>

      {/* Main Map & Sidebar Canvas */}
      <div className="flex-1 w-full relative z-0 flex">
        {/* Map Canvas */}
        <div className="flex-1 h-full relative">
          {pinsLoading || territoriesLoading || dnkLoading || pestRiskLoading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50 z-20">
              <span className="text-gray-500 font-medium text-sm">Loading map layers & territory boundaries...</span>
            </div>
          ) : null}


          <MapContainer 
            center={[39.7817, -89.6501]} 
            zoom={15} 
            className="w-full h-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Drawing Events Controller */}
            <MapDrawingController
              isDrawing={isDrawing}
              onAddPoint={(pt) => setDraftPoints((prev) => [...prev, pt])}
            />

            {/* Active Drawing Preview */}
            {isDrawing && draftPoints.length > 0 && (
              <>
                <Polygon
                  positions={draftPoints}
                  pathOptions={{
                    color: '#6366f1',
                    fillColor: '#818cf8',
                    fillOpacity: 0.35,
                    dashArray: '6, 6',
                    weight: 2
                  }}
                />
                {draftPoints.map((pt, idx) => (
                  <Marker key={`draft-pt-${idx}`} position={pt} />
                ))}
              </>
            )}

            {/* Render Saved Territories */}
            {showTerritories && territories.map((territory) => {
              const isSelected = selectedTerritory?.id === territory.id;
              const coords = territory.coordinates && Array.isArray(territory.coordinates) 
                ? territory.coordinates 
                : [];
              if (coords.length < 3) return null;

              return (
                <Polygon
                  key={territory.id}
                  positions={coords}
                  pathOptions={{
                    color: territory.color || '#3b82f6',
                    fillColor: territory.color || '#3b82f6',
                    fillOpacity: isSelected ? 0.45 : 0.2,
                    weight: isSelected ? 3 : 2
                  }}
                  eventHandlers={{
                    click: () => {
                      if (!isDrawing) {
                        setSelectedTerritory(territory);
                      }
                    }
                  }}
                >
                  <Tooltip sticky>
                    <div className="font-semibold text-xs">
                      {territory.name}
                      {territory.assignedRep && (
                        <div className="text-[11px] text-gray-500 font-normal">
                          Rep: {territory.assignedRep.name || territory.assignedRep.email}
                        </div>
                      )}
                      <div className="text-[10px] text-indigo-600 font-bold mt-0.5">
                        Target Quota: {territory.quotaTarget} deals
                      </div>
                    </div>
                  </Tooltip>
                </Polygon>
              );
            })}

            {/* Render Canvass Pins */}
            {showPins && pins.map((pin: any) => (
              <Marker key={pin.id} position={[Number(pin.lat), Number(pin.lng)]}>
                <Popup>
                  <div className="p-1 min-w-[210px]">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-gray-900 text-sm">{pin.address}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold tracking-wider ${getStatusColor(pin.status)}`}>
                        {pin.status?.replace('_', ' ')}
                      </span>
                    </div>
                    {pin.territory && (
                      <div className="text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded mb-2 font-medium">
                        Territory: {pin.territory.name}
                      </div>
                    )}
                    <p className="text-xs text-gray-600 mb-2">{pin.notes || 'No visit notes'}</p>
                    <div className="text-[11px] text-gray-400 border-t pt-1.5 flex justify-between">
                      <span>Rep: {pin.salesRep?.email ? pin.salesRep.email.split('@')[0] : 'Unassigned'}</span>
                      {pin.isDoNotKnock && <span className="text-red-500 font-bold">DNK FLAGGED</span>}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Render Do-Not-Knock Compliance Markers */}
            {showDnk && dnkRecords.map((dnk) => (
              <Marker 
                key={dnk.id} 
                position={[Number(dnk.lat), Number(dnk.lng)]}
                icon={dnkIcon}
              >
                <Popup>
                  <div className="p-2 min-w-[220px]">
                    <div className="flex items-center gap-1.5 text-red-600 font-bold text-sm mb-1">
                      <AlertTriangle size={16} />
                      DO NOT KNOCK
                    </div>
                    <div className="font-semibold text-gray-900 text-xs mb-1">
                      {dnk.address}
                    </div>
                    <div className="text-[11px] px-2 py-0.5 bg-red-50 text-red-700 rounded font-semibold mb-2">
                      Reason: {dnk.reason?.replace(/_/g, ' ')}
                    </div>
                    {dnk.notes && (
                      <p className="text-xs text-gray-600 italic mb-2">
                        "{dnk.notes}"
                      </p>
                    )}
                    <div className="border-t pt-2 flex justify-between items-center text-[10px] text-gray-400">
                      <span>{dnk.expiresAt ? `Expires: ${new Date(dnk.expiresAt).toLocaleDateString()}` : 'Permanent Restriction'}</span>
                      <button
                        onClick={() => deleteDnkMutation.mutate(dnk.id)}
                        className="text-red-600 hover:text-red-800 font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Render AI Pest Risk Heatmap Circles */}
            {showPestRisk && pestRiskHeatmap.map((point) => {
              const color = point.riskLevel === 'CRITICAL' ? '#ef4444' 
                : point.riskLevel === 'HIGH' ? '#f97316'
                : point.riskLevel === 'MEDIUM' ? '#eab308'
                : '#22c55e';

              return (
                <CircleMarker
                  key={`pest-risk-${point.propertyId}`}
                  center={[Number(point.lat), Number(point.lng)]}
                  radius={16}
                  pathOptions={{
                    color: color,
                    fillColor: color,
                    fillOpacity: 0.55,
                    weight: 2
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <div className="font-bold flex items-center gap-1">
                        <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        {point.overallRiskScore}% Risk • {point.riskLevel}
                      </div>
                      <div className="text-[11px] text-gray-600">{point.primaryTargetPest}</div>
                    </div>
                  </Tooltip>
                  <Popup>
                    <div className="p-2 min-w-[260px]">
                      <div className="flex items-center justify-between gap-2 mb-1.5 border-b pb-1.5">
                        <span className="font-bold text-xs text-gray-900 truncate">{point.address}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                          point.riskLevel === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                          point.riskLevel === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                          point.riskLevel === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-700'
                        }`}>
                          {point.riskLevel}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs mb-2 bg-gray-50 p-2 rounded">
                        <div>
                          <div className="text-[10px] text-gray-500 uppercase font-semibold">Risk Score</div>
                          <div className="text-base font-extrabold text-gray-900">{point.overallRiskScore}%</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-gray-500 uppercase font-semibold">Resurgence In</div>
                          <div className="text-base font-extrabold text-amber-600">{point.daysToProjectedResurgence} days</div>
                        </div>
                      </div>

                      <div className="text-xs text-gray-700 mb-1.5">
                        <span className="font-semibold text-gray-900">Target Pest: </span>
                        {point.primaryTargetPest} ({point.resurgenceProbability}% chance)
                      </div>

                      <div className="text-[11px] text-gray-600 mb-2 bg-blue-50 p-2 rounded border border-blue-100">
                        <div className="font-semibold text-blue-900 mb-0.5">Recommended Action:</div>
                        {point.recommendedTreatment}
                      </div>

                      {point.upsellRecommendation && (
                        <div className="text-[11px] text-emerald-800 mb-2 bg-emerald-50 p-1.5 rounded border border-emerald-100">
                          <span className="font-bold">Upsell Opportunity: </span>
                          {point.upsellRecommendation}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 border-t pt-2">
                        <a
                          href={`/customers`}
                          className="flex-1 text-center py-1 px-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-semibold"
                        >
                          View Property in CRM
                        </a>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>

        </div>

        {/* Right Sidebar: Territory Quota & Penetration Analytics */}
        {selectedTerritory && (
          <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full shadow-lg z-10 transition-all">
            <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div 
                  className="w-3.5 h-3.5 rounded-full" 
                  style={{ backgroundColor: selectedTerritory.color || '#3b82f6' }}
                />
                <h3 className="font-bold text-gray-900 text-sm truncate max-w-[180px]">
                  {selectedTerritory.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTerritory(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-5">
              {/* Assigned Rep Details */}
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 flex items-center gap-3">
                <div className="p-2 bg-white rounded-md shadow-xs text-indigo-600">
                  <UserCheck size={18} />
                </div>
                <div className="text-xs">
                  <span className="text-gray-400 block font-medium">Assigned Representative</span>
                  <span className="text-gray-900 font-semibold">
                    {selectedTerritory.assignedRep?.name || selectedTerritory.assignedRep?.email || 'Unassigned'}
                  </span>
                </div>
              </div>

              {/* Analytics Section */}
              {analyticsLoading ? (
                <div className="py-8 text-center text-xs text-gray-400">
                  Loading penetration & quota analytics...
                </div>
              ) : analytics ? (
                <>
                  {/* Quota Progress */}
                  <div>
                    <div className="flex justify-between items-center text-xs mb-1.5 font-medium">
                      <span className="text-gray-600 flex items-center gap-1">
                        <Target size={14} className="text-indigo-600" />
                        Quota Attainment
                      </span>
                      <span className="font-bold text-gray-900">
                        {analytics.dealsClosed} / {analytics.quotaTarget} deals ({analytics.quotaAttainmentPercent}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className={`h-2.5 rounded-full ${
                          analytics.quotaAttainmentPercent >= 100 
                            ? 'bg-green-500' 
                            : analytics.quotaAttainmentPercent >= 50 
                            ? 'bg-indigo-600' 
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(analytics.quotaAttainmentPercent, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Penetration Stats */}
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-indigo-50 border border-indigo-100 p-2.5 rounded-lg">
                      <span className="text-[11px] text-indigo-700 block font-medium">Doors Knocked</span>
                      <span className="text-xl font-bold text-indigo-900">{analytics.totalDoorsKnocked}</span>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-lg">
                      <span className="text-[11px] text-emerald-700 block font-medium">Penetration Rate</span>
                      <span className="text-xl font-bold text-emerald-900">{analytics.penetrationRate}%</span>
                    </div>
                  </div>

                  {/* Pin Status Breakdown */}
                  <div>
                    <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <BarChart2 size={13} />
                      Knock Breakdown
                    </h4>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between items-center p-2 rounded bg-green-50 border border-green-100">
                        <span className="text-green-800 font-medium">Deals Closed (Sold)</span>
                        <span className="font-bold text-green-900">{analytics.dealsClosed}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 rounded bg-blue-50 border border-blue-100">
                        <span className="text-blue-800 font-medium">Pitched / Qualified</span>
                        <span className="font-bold text-blue-900">{analytics.leadsPitched}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 rounded bg-gray-50 border border-gray-100">
                        <span className="text-gray-700 font-medium">Not Home</span>
                        <span className="font-bold text-gray-900">{analytics.notHomeCount}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 rounded bg-amber-50 border border-amber-100">
                        <span className="text-amber-800 font-medium">Not Interested</span>
                        <span className="font-bold text-amber-900">{analytics.notInterestedCount}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 rounded bg-red-50 border border-red-100">
                        <span className="text-red-800 font-medium">Do Not Knock</span>
                        <span className="font-bold text-red-900">{analytics.doNotKnockCount}</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Territory Delete Action */}
            <div className="p-3 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => {
                  if (confirm(`Are you sure you want to delete territory "${selectedTerritory.name}"?`)) {
                    deleteTerritoryMutation.mutate(selectedTerritory.id);
                  }
                }}
                className="w-full py-1.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 size={14} />
                Delete Territory
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Save Territory Boundary */}
      {showTerritoryModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 border border-gray-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Layers size={18} className="text-indigo-600" />
                Save New Sales Territory
              </h3>
              <button 
                onClick={() => setShowTerritoryModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDraftTerritory} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Territory Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Springfield North Subdivisions"
                  value={newTerritoryName}
                  onChange={(e) => setNewTerritoryName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Monthly Deal Quota</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newQuotaTarget}
                    onChange={(e) => setNewQuotaTarget(Number(e.target.value))}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Boundary Color</label>
                  <input
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="w-full h-9 p-1 border rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Assign Sales Rep (Email)</label>
                <input
                  type="email"
                  placeholder="rep@fieldservice.com (optional)"
                  value={newRepEmail}
                  onChange={(e) => setNewRepEmail(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="bg-indigo-50 p-2.5 rounded text-indigo-700">
                Boundaries defined: <span className="font-bold">{draftPoints.length} GPS polygon points</span>.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowTerritoryModal(false)}
                  className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTerritoryMutation.isPending}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  {createTerritoryMutation.isPending ? 'Saving...' : 'Create Territory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Do-Not-Knock Record */}
      {showDnkModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 border border-gray-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2 text-red-600">
                <ShieldAlert size={18} />
                Add Do-Not-Knock Compliance Record
              </h3>
              <button 
                onClick={() => setShowDnkModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDnk} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Restricted Street Address</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1042 Evergreen Terrace"
                  value={dnkAddress}
                  onChange={(e) => setDnkAddress(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Latitude</label>
                  <input
                    type="text"
                    required
                    value={dnkLat}
                    onChange={(e) => setDnkLat(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Longitude</label>
                  <input
                    type="text"
                    required
                    value={dnkLng}
                    onChange={(e) => setDnkLng(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Compliance Reason</label>
                <select
                  value={dnkReason}
                  onChange={(e) => setDnkReason(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none bg-white"
                >
                  <option value="REQUESTED_NO_SOLICITATION">Explicit No Solicitation Sign / Verbal Request</option>
                  <option value="TRESPASSING_WARNING">Trespassing / Legal Restraining Notice</option>
                  <option value="MUNICIPAL_ORDINANCE">Municipal Anti-Canvassing Ordinance</option>
                  <option value="AGGRESSIVE_BEHAVIOR">Aggressive Pet / Threatening Resident</option>
                  <option value="DO_NOT_CONTACT_REGISTRY">State/Local Do-Not-Contact Registry</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Internal Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional context for sales reps..."
                  value={dnkNotes}
                  onChange={(e) => setDnkNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowDnkModal(false)}
                  className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createDnkMutation.isPending}
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  {createDnkMutation.isPending ? 'Saving...' : 'Add DNK Flag'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
