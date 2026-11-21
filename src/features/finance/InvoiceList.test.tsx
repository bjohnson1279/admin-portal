import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import InvoiceList from './InvoiceList';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}));

describe('InvoiceList', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('lists invoices and marks an unpaid invoice as paid', async () => {
    (axios.get as any).mockResolvedValue({
      data: [
        {
          id: 'inv-12345678',
          createdAt: '2026-11-10T10:00:00Z',
          totalAmount: 199.5,
          status: 'unpaid',
          job: { customer: { name: 'Sunrise Bakery' } },
        },
      ],
    });
    (axios.patch as any).mockResolvedValueOnce({ data: { id: 'inv-12345678', status: 'paid' } });

    render(
      <QueryClientProvider client={queryClient}>
        <InvoiceList />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Sunrise Bakery')).toBeInTheDocument();
      expect(screen.getByText('$199.50')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark as Paid/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith('/api/v1/finance/invoices/inv-12345678/status');
    });
  });

  it('shows empty state when no invoices exist', async () => {
    (axios.get as any).mockResolvedValueOnce({ data: [] });

    render(
      <QueryClientProvider client={queryClient}>
        <InvoiceList />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('No invoices found.')).toBeInTheDocument();
    });
  });
});
