import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TimeTracker from './TimeTracker';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../jobs/useJobPage', () => ({
  useJobPage: vi.fn(() => ({
    jobs: [
      {
        id: 'job-1',
        technicianId: 'tech-1',
        status: 'scheduled',
        scheduledStart: new Date(Date.now() + 3600000).toISOString(),
        property: { address: '123 Maple St' },
      },
      {
        id: 'job-2',
        technicianId: 'tech-2',
        status: 'in_progress',
        actualArrival: new Date().toISOString(),
        property: { address: '456 Oak Ave' },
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

describe('TimeTracker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
  });

  it('renders technician cards with Clock In / Clock Out actions and Available state', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        { id: 'tech-1', user: { email: 'alice@example.com' } },
        { id: 'tech-2', user: { email: 'bob@example.com' } },
        { id: 'tech-3', user: { email: 'carol@example.com' } },
      ],
    } as any);
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ok: true } } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <TimeTracker />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('alice')).toBeInTheDocument();
      expect(screen.getByText('bob')).toBeInTheDocument();
      expect(screen.getByText('carol')).toBeInTheDocument();
    });

    expect(screen.getByText('123 Maple St')).toBeInTheDocument();
    expect(screen.getByText('On Site')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clock In' }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/v1/jobs/job-1/clock-in',
        {},
        expect.any(Object)
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clock Out' }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/v1/jobs/job-2/clock-out',
        {},
        expect.any(Object)
      );
    });
  });
});
