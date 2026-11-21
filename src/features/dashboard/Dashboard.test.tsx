import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiFetch } from '../../auth/apiClient';
import Dashboard from './Dashboard';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div data-testid="chart">{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  CartesianGrid: () => null,
}));

describe('Admin Executive Dashboard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    window.alert = vi.fn();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders KPI metric cards and triggers scheduled delivery alert', async () => {
    (apiFetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        mrr: 12500,
        arr: 150000,
        totalCommissions: 3200,
        totalRevenue: 84000,
        activeContractsCount: 48,
        techLeaderboard: [{ name: 'Alex', count: 14 }],
        salesLeaderboard: [{ name: 'Jordan', revenue: 9500 }],
      }),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <Dashboard />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Executive Dashboard')).toBeInTheDocument();
      expect(screen.getByText('$84,000')).toBeInTheDocument();
      expect(screen.getByText('$12,500')).toBeInTheDocument();
      expect(screen.getByText('48')).toBeInTheDocument();
      expect(screen.getByText('$3,200')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Schedule Delivery/i }));
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Scheduled delivery configured'));
  });
});
