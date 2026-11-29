import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Clock, Shield, Server, FileText } from 'lucide-react';
import { apiFetch } from '../../auth/apiClient';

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

function normalizeAuditLog(raw: any): AuditLog {
  return {
    id: String(raw.id),
    action: String(raw.action || 'EVENT'),
    entityType: String(raw.entityType ?? raw.entity_type ?? 'Record'),
    entityId: String(raw.entityId ?? raw.entity_id ?? ''),
    actorRole: raw.actorRole ?? raw.actor_role ?? null,
    actorId: raw.actorId ?? raw.actor_id ?? null,
    newValues: raw.newValues ?? raw.new_values ?? {},
    ipAddress: raw.ipAddress ?? raw.ip_address ?? null,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
  };
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ entityType, entityId }) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchLogs = async () => {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        if (entityType) params.set('entityType', entityType);
        if (entityId) params.set('entityId', entityId);
        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await apiFetch(`/api/v1/audit-logs${query}`);
        if (!res?.ok) throw new Error('Failed to load audit logs');
        const data = await res.json();
        const items = Array.isArray(data) ? data : data?.items ?? data?.logs ?? [];
        if (active) setLogs(items.map(normalizeAuditLog));
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'Failed to load activity feed');
          setLogs([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchLogs();
    return () => {
      active = false;
    };
  }, [entityType, entityId]);

  if (loading) return <div className="p-4 text-gray-500 animate-pulse">Loading activity feed...</div>;

  const getIcon = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE':
      case 'POST':
        return <FileText className="h-4 w-4 text-green-500" />;
      case 'UPDATE':
      case 'PATCH':
      case 'PUT':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'DELETE':
        return <Shield className="h-4 w-4 text-red-500" />;
      default:
        return <Server className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200">
      <div className="px-4 py-3 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Activity & Audit Trail</h3>
      </div>
      <div className="p-4">
        {error && (
          <div role="alert" className="mb-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">
            {error}
          </div>
        )}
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
                          <span className="font-medium text-gray-900">{log.actorRole || 'System'}</span> {log.action}d{' '}
                          <span className="font-medium">{log.entityType}</span> ({log.entityId.substring(0, 8)})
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
