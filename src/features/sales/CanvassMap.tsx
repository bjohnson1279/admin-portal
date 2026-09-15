import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Map, MapPin } from 'lucide-react';

// Fix for default marker icon in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const API_BASE = 'http://localhost:8002/api/v1';

export default function CanvassMap() {
  const { data: pins = [], isLoading } = useQuery({
    queryKey: ['canvass_pins'],
    queryFn: async () => (await axios.get(`${API_BASE}/sales/pins`)).data
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'SOLD': return 'text-green-600 bg-green-100';
      case 'NOT_HOME': return 'text-gray-600 bg-gray-100';
      case 'NOT_INTERESTED': return 'text-red-600 bg-red-100';
      case 'PITCHED': return 'text-blue-600 bg-blue-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      
      <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center z-10 relative">
        <div className="flex items-center gap-2 text-gray-800 font-semibold">
          <Map size={20} />
          <h2>Territory Canvassing Map</h2>
        </div>
        <div className="flex gap-2 text-sm">
          <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 font-medium">Sold: {pins.filter((p:any) => p.status === 'SOLD').length}</span>
          <span className="px-3 py-1 rounded-full bg-gray-200 text-gray-700 font-medium">Total Pins: {pins.length}</span>
        </div>
      </div>

      <div className="flex-1 w-full relative z-0">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
            <span className="text-gray-500">Loading map data...</span>
          </div>
        ) : (
          <MapContainer 
            center={[39.7817, -89.6501]} 
            zoom={15} 
            className="w-full h-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {pins.map((pin: any) => (
              <Marker key={pin.id} position={[Number(pin.lat), Number(pin.lng)]}>
                <Popup>
                  <div className="p-1 min-w-[200px]">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-gray-900">{pin.address}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold tracking-wider ${getStatusColor(pin.status)}`}>
                        {pin.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{pin.notes}</p>
                    <div className="text-xs text-gray-400 border-t pt-2 mt-2">
                      Rep: {pin.salesRep?.email.split('@')[0]}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>
    </div>
  );
}
