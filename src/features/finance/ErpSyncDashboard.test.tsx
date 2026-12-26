import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import ErpSyncDashboard from './ErpSyncDashboard';

vi.mock('../../auth/apiClient', () => ({
  default: { post: vi.fn() },
}));

describe('ErpSyncDashboard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('triggers a manual ERP sync and displays the sync log entry', async () => {
    (axios.post as any).mockResolvedValueOnce({
      data: {
        provider: 'xero',
        resourceType: 'invoice',
        resourceId: 'inv-999',
        status: 'success',
        syncTimestamp: '2026-11-20T12:00:00Z',
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ErpSyncDashboard />
      </QueryClientProvider>
    );

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'xero' } });
    fireEvent.change(selects[1], { target: { value: 'invoice' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. inv-12345'), { target: { value: 'inv-999' } });

    fireEvent.click(screen.getByRole('button', { name: /Trigger Sync/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        '/api/v1/finance/integrations/erp/sync',
        expect.objectContaining({
          provider: 'xero',
          resourceType: 'invoice',
          resourceId: 'inv-999',
        })
      );
      expect(screen.getByText('ID: inv-999')).toBeInTheDocument();
      expect(screen.getByText('SUCCESS')).toBeInTheDocument();
    });
  });

  it('disables the sync button and shows progress while a sync is pending', async () => {
    let finish!: (value: unknown) => void;
    (axios.post as any).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));

    render(
      <QueryClientProvider client={queryClient}>
        <ErpSyncDashboard />
      </QueryClientProvider>
    );

    fireEvent.change(screen.getByPlaceholderText('e.g. inv-12345'), { target: { value: 'inv-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Trigger Sync/i }));

    expect(await screen.findByRole('button', { name: /Syncing/i })).toBeDisabled();

    finish({ data: { provider: 'xero', resourceType: 'invoice', resourceId: 'inv-1', status: 'success', syncTimestamp: '2026-11-20T12:00:00Z' } });
    expect(await screen.findByRole('button', { name: /Trigger Sync/i })).toBeInTheDocument();
  });
});
