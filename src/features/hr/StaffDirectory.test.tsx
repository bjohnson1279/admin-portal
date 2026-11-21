import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import StaffDirectory from './StaffDirectory';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn() },
}));

describe('StaffDirectory', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders staff cards with certification status and D2D sales commissions', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: [
        {
          id: 'u-1',
          email: 'marcus@example.com',
          role: 'DOOR_TO_DOOR_SALES',
          certifications: [
            { id: 'c-1', course: { title: 'State Applicator' }, expiresAt: '2029-01-01T00:00:00Z' },
          ],
          commissions: [{ amount: '250.50' }, { amount: '149.50' }],
        },
      ],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <StaffDirectory />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('HR & Staff Directory')).toBeInTheDocument();
      expect(screen.getByText('marcus')).toBeInTheDocument();
      expect(screen.getByText('State Applicator')).toBeInTheDocument();
      expect(screen.getByText('Active')).toBeInTheDocument();
      expect(screen.getByText('$400.00')).toBeInTheDocument();
    });
  });
});
