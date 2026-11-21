import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import ChurnRiskDashboard from './ChurnRiskDashboard';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn() },
}));

describe('ChurnRiskDashboard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('renders customer health scores and risk badges from API', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: [
        { id: '1', customerName: 'Northside Foods', healthScore: 38, riskLevel: 'High', factors: ['Overdue invoice'] },
        { id: '2', customerName: 'Green Valley Inn', healthScore: 92, riskLevel: 'Low', factors: [] },
      ],
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ChurnRiskDashboard />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Churn Risk Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Northside Foods')).toBeInTheDocument();
      expect(screen.getByText('38/100')).toBeInTheDocument();
      expect(screen.getByText('High Risk')).toBeInTheDocument();
      expect(screen.getByText('Overdue invoice')).toBeInTheDocument();
    });
  });
});
