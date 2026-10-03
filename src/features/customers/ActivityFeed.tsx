import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import { Clock, User, Shield, Server, FileText } from 'lucide-react';

interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorRole: string | null;
  actorId: string | null;
  newValues: any;
  ipAddress: string | null;
  createdAt: string;
}

interface ActivityFeedProps {
  entityType?: string;
  entityId?: string;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ entityType, entityId }) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Mock fetch for now, to be wired to GET /api/v1/audit-logs
    // In a real scenario, this would filter by entityType/entityId if provided
    const fetchLogs = async () => {
      try {
        setLoading(true);
        // Using a mock response since we don't have the explicit backend endpoint built for GET audit-logs yet,
        // but we'd fetch from an API like this:
        // const res = await axios.get(`/api/v1/audit-logs${entityId ? `?entityId=${entityId}` : ''}`);
        
        const mockLogs: AuditLog[] = [
          {
            id: '1',
            action: 'UPDATE',
            entityType: 'Customer',
            entityId: entityId || 'cust-123',
            actorRole: 'DISPATCHER',
            actorId: 'usr-456',
            newValues: { status: 'ACTIVE' },
            ipAddress: '192.168.1.5',
            createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString()
          },
          {
            id: '2',
            action: 'CREATE',
            entityType: 'Job',
            entityId: 'job-789',
            actorRole: 'SYSTEM',
            actorId: null,
            newValues: { status: 'SCHEDULED' },
            ipAddress: '127.0.0.1',
            createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString()
          }
        ];
        
        setLogs(mockLogs);
      } catch (err) {
        console.error('Failed to fetch logs', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [entityId]);

  if (loading) return <div className="p-4 text-gray-500 animate-pulse">Loading activity feed...</div>;

  const getIcon = (action: string) => {
    switch(action.toUpperCase()) {
      case 'CREATE':
      case 'POST': return <FileText className="h-4 w-4 text-green-500" />;
      case 'UPDATE':
      case 'PATCH':
      case 'PUT': return <Clock className="h-4 w-4 text-blue-500" />;
      case 'DELETE': return <Shield className="h-4 w-4 text-red-500" />;
      default: return <Server className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200">
      <div className="px-4 py-3 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Activity & Audit Trail</h3>
      </div>
      <div className="p-4">
        <div className="flow-root">
          <ul className="-mb-8">
            {logs.map((log, idx) => (
              <li key={log.id}>
                <div className="relative pb-8">
                  {idx !== logs.length - 1 ? (
                    <span className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200" aria-hidden="true"></span>
                  ) : null}
                  <div className="relative flex space-x-3">
                    <div>
                      <span className="h-8 w-8 rounded-full bg-gray-50 flex items-center justify-center ring-8 ring-white border border-gray-200">
                        {getIcon(log.action)}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 justify-between space-x-4 pt-1.5">
                      <div>
                        <p className="text-sm text-gray-500">
                          <span className="font-medium text-gray-900">{log.actorRole || 'System'}</span> {log.action}d <span className="font-medium">{log.entityType}</span> ({log.entityId.substring(0,8)})
                        </p>
                        <div className="mt-1 text-xs text-gray-400 font-mono bg-gray-50 p-2 rounded max-w-lg truncate">
                          {JSON.stringify(log.newValues)}
                        </div>
                      </div>
                      <div className="whitespace-nowrap text-right text-sm text-gray-500">
                        <time dateTime={log.createdAt}>{format(new Date(log.createdAt), 'MMM d, h:mm a')}</time>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
            {logs.length === 0 && (
              <li className="text-sm text-gray-500 italic py-4">No recent activity.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
};
