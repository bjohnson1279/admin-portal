import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ActivityFeed } from './ActivityFeed';
import { apiFetch } from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('ActivityFeed', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('fetches and renders camelCase and snake_case audit trail entries', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: '1',
          action: 'UPDATE',
          entityType: 'Customer',
          entityId: 'cust-999',
          actorRole: 'DISPATCHER',
          newValues: { status: 'ACTIVE' },
          createdAt: '2026-11-28T10:00:00Z',
        },
        {
          id: '2',
          action: 'DELETE',
          entity_type: 'Job',
          entity_id: 'job-789',
          actor_role: 'SYSTEM',
          new_values: { status: 'CANCELLED' },
          created_at: '2026-11-28T09:00:00Z',
        },
      ],
    } as any);

    render(<ActivityFeed entityType="Customer" entityId="cust-999" />);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/api/v1/audit-logs?entityType=Customer&entityId=cust-999');
      expect(screen.getByText('Activity & Audit Trail')).toBeInTheDocument();
      expect(screen.getByText('DISPATCHER')).toBeInTheDocument();
      expect(screen.getByText('Customer')).toBeInTheDocument();
      expect(screen.getByText('SYSTEM')).toBeInTheDocument();
    });
  });

  it('renders error banner and empty state when audit-logs request fails', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ ok: false, status: 500 } as any);
    render(<ActivityFeed />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Failed to load audit logs/i);
      expect(screen.getByText('No recent activity.')).toBeInTheDocument();
    });
  });
});
