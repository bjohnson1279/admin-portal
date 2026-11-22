import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TerritoryManager from './TerritoryManager';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('TerritoryManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sales territories table with assigned reps and quotas', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        {
          id: 'terr-1',
          name: 'North Metro',
          description: 'Suburban zone',
          assignedRepId: 'rep-1',
          assignedRep: { email: 'rep@example.com', name: 'Sam Rep' },
          color: '#3b82f6',
          quotaTarget: 15000,
          isActive: true,
        },
      ],
    } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <TerritoryManager />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Territory Management')).toBeInTheDocument();
      expect(screen.getByText('North Metro')).toBeInTheDocument();
    });
  });
});
