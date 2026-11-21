import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import DoNotKnockManager from './DoNotKnockManager';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn(), delete: vi.fn() },
}));

describe('DoNotKnockManager', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders DNK records, filters by search term, and deletes a record', async () => {
    (axios.get as any).mockResolvedValue({
      data: [
        { id: 'dnk-1', address: '101 Birch Ln', reason: 'HOA Restriction', expiresAt: null, createdAt: '2026-11-01T00:00:00Z' },
        { id: 'dnk-2', address: '202 Cedar Ct', reason: 'Customer Request', expiresAt: null, createdAt: '2026-11-02T00:00:00Z' },
      ],
    });
    (axios.delete as any).mockResolvedValueOnce({ data: { success: true } });

    render(
      <QueryClientProvider client={queryClient}>
        <DoNotKnockManager />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('101 Birch Ln')).toBeInTheDocument();
      expect(screen.getByText('202 Cedar Ct')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Search by address or reason/i), { target: { value: 'Birch' } });
    expect(screen.getByText('101 Birch Ln')).toBeInTheDocument();
    expect(screen.queryByText('202 Cedar Ct')).not.toBeInTheDocument();

    const rowButtons = screen.getAllByRole('button');
    fireEvent.click(rowButtons[rowButtons.length - 1]);

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith('/api/v1/sales/territories/dnk/dnk-1');
    });
  });
});
