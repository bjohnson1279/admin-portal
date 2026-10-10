import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Phone, Mail, MessageSquare, StickyNote, ArrowLeft, Pin, MapPin } from 'lucide-react';
import PropertyPhotoTimeline from './PropertyPhotoTimeline';
import PestRiskCard from '../analytics/PestRiskCard';
import { ActivityFeed } from './ActivityFeed';
import CallbackWorkspace from '../callbacks/CallbackWorkspace';

const API_BASE = 'http://localhost:8002/api/v1';

export default function Customer360() {
  const { id } = useParams();
  
  const { data: customer, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: async () => (await axios.get(`${API_BASE}/customers/${id}`)).data
  });

  if (isLoading) return <div className="p-8 text-gray-500">Loading Customer 360...</div>;
  if (!customer) return <div className="p-8 text-red-500">Customer not found.</div>;

  // Combine logs and notes into a unified feed
  const feed = [
    ...customer.contactLogs.map((log: any) => ({ ...log, type: 'log', date: log.chronologicalTimestamp })),
    ...customer.internalNotes.map((note: any) => ({ ...note, type: 'note', date: note.createdAt }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const getChannelIcon = (channel: string) => {
    switch(channel) {
      case 'PHONE': return <Phone size={16} className="text-blue-500" />;
      case 'EMAIL': return <Mail size={16} className="text-purple-500" />;
      default: return <MessageSquare size={16} className="text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <details><summary>Callback and warranty history</summary><CallbackWorkspace mode="staff" customerId={id} /></details>
      <Link to="/customers" className="text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1">
        <ArrowLeft size={16} /> Back to Directory
      </Link>
      
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h1 className="text-3xl font-bold text-gray-900">{customer.name}</h1>
        <p className="text-gray-500">{customer.user?.email}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Left Col: Omni-channel feed */}
        <div className="md:col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Communication Timeline</h2>
            <button className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm hover:bg-blue-700">
              + Log Contact
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative">
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-100 z-0"></div>
            
            <div className="divide-y divide-gray-100">
              {feed.length === 0 && <div className="p-6 text-gray-500 text-center">No communications yet.</div>}
              
              {feed.map((item: any, i: number) => (
                <div key={item.id || i} className="p-6 flex gap-4 relative z-10 hover:bg-gray-50 transition-colors">
                  <div className="flex-shrink-0 w-12 h-12 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center z-10 shadow-sm">
                    {item.type === 'note' ? <StickyNote size={18} className="text-amber-500" /> : getChannelIcon(item.channel)}
                  </div>
                  
                  <div className="flex-1 pt-1">
                    <div className="flex justify-between items-start mb-1">
                      <div>
                        {item.type === 'note' ? (
                          <span className="font-bold text-gray-900 flex items-center gap-1">
                            Internal Note {item.isPinned && <Pin size={14} className="text-red-500" />}
                          </span>
                        ) : (
                          <span className="font-bold text-gray-900 capitalize">
                            {item.direction.toLowerCase()} {item.channel.toLowerCase()}
                          </span>
                        )}
                        <span className="text-gray-500 text-sm ml-2">by {item.author?.email || item.user?.email || 'System'}</span>
                      </div>
                      <span className="text-xs text-gray-400 font-medium">
                        {new Date(item.date).toLocaleString()}
                      </span>
                    </div>
                    
                    <div className={`mt-2 p-3 rounded-lg text-sm ${item.type === 'note' ? 'bg-amber-50 border border-amber-100 text-amber-900' : 'bg-gray-50 border border-gray-100 text-gray-700'}`}>
                      {item.summary || item.noteText}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-8">
            <ActivityFeed entityType="Customer" entityId={id} />
          </div>
        </div>

        {/* Right Col: Details */}
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="font-bold text-gray-800 mb-3 border-b pb-2">Service Locations</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              {customer.properties.map((p: any) => (
                <li key={p.id} className="flex flex-col gap-2 border-b pb-2 last:border-b-0">
                  <div className="flex gap-2">
                    <MapPin size={16} className="flex-shrink-0 mt-0.5 text-gray-400" />
                    <span>{p.address}<br/>{p.city}, {p.state} {p.zipCode}</span>
                  </div>
                  <PestRiskCard propertyId={p.id} address={p.address} />
                  <PropertyPhotoTimeline propertyId={p.id} address={p.address} />
                </li>

              ))}
            </ul>
          </div>
          
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="font-bold text-gray-800 mb-3 border-b pb-2">Active Contracts</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              {customer.contracts.map((c: any) => (
                <li key={c.id} className="flex justify-between items-center bg-gray-50 p-2 rounded">
                  <span className="font-medium">{c.cadence}</span>
                  <span className="text-green-600 font-bold">${c.recurringAmount}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
