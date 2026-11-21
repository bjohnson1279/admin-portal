import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import CustomerDirectory from './CustomerDirectory';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn() },
}));

describe('CustomerDirectory', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders customer accounts with links to 360 profiles', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: [
        {
          id: 'cust-1',
          name: 'Apex Warehousing',
          user: { email: 'ops@apex.example' },
          properties: [{ id: 'p-1' }, { id: 'p-2' }],
        },
      ],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CustomerDirectory />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Apex Warehousing')).toBeInTheDocument();
      expect(screen.getByText('ops@apex.example')).toBeInTheDocument();
      expect(screen.getByText('2 Properties')).toBeInTheDocument();
    });
  });
});
