import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import QuotesList from './QuotesList';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}));

describe('QuotesList', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders quotes from API and accepts a draft quote', async () => {
    (axios.get as any).mockResolvedValue({
      data: [
        {
          id: 'q-1',
          customer: { name: 'Acme Corp' },
          totalAmount: 450,
          status: 'draft',
          createdAt: '2026-11-01T12:00:00Z',
        },
      ],
    });
    (axios.patch as any).mockResolvedValueOnce({ data: { id: 'q-1', status: 'accepted' } });

    render(
      <QueryClientProvider client={queryClient}>
        <QuotesList />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
      expect(screen.getByText('$450.00')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Accept/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith('/api/v1/finance/quotes/q-1/accept');
    });
  });

  it('renders empty state when no quotes exist', async () => {
    (axios.get as any).mockResolvedValueOnce({ data: [] });

    render(
      <QueryClientProvider client={queryClient}>
        <QuotesList />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/No quotes found/i)).toBeInTheDocument();
    });
  });
});
