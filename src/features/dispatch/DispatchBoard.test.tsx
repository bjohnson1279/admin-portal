import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DispatchBoard from './DispatchBoard';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../jobs/useJobPage', () => ({
  useJobPage: vi.fn(() => ({
    jobs: [
      {
        id: 'job-1',
        technicianId: null,
        status: 'draft',
        customerNotes: 'Ants in kitchen',
        customer: { name: 'Unassigned Client' },
        property: { address: '100 Main St' },
      },
      {
        id: 'job-2',
        technicianId: 'tech-1',
        status: 'scheduled',
        scheduledStart: new Date().toISOString(),
        customer: { name: 'Assigned Client' },
        property: { address: '200 Oak Ave' },
      },
    ],
    isLoading: false,
    page: 1,
    hasMore: false,
    nextPage: vi.fn(),
    prevPage: vi.fn(),
  })),
  JobPageControls: () => <div data-testid="job-page-controls" />,
}));

describe('DispatchBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders unassigned and technician columns with their respective jobs', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [{ id: 'tech-1', user: { email: 'alex@example.com' } }],
    } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <DispatchBoard />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Unassigned')).toBeInTheDocument();
      expect(screen.getByText('alex')).toBeInTheDocument();
      expect(screen.getByText('Unassigned Client')).toBeInTheDocument();
      expect(screen.getByText('Assigned Client')).toBeInTheDocument();
      expect(screen.getAllByText(/Customer note:/)).toHaveLength(1);
      expect(screen.getByText('Customer note: Ants in kitchen')).toBeInTheDocument();
    });
  });
});
