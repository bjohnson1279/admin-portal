import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import FinanceDashboard from './FinanceDashboard';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('./InvoiceList', () => ({
  default: () => <div data-testid="mock-invoice-list">Invoices Section</div>,
}));

describe('FinanceDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state then financial KPI cards and invoice list', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        mrr: 14500,
        arr: 174000,
        activeContractsCount: 82,
        totalCommissions: 3250,
      },
    } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <FinanceDashboard />
      </QueryClientProvider>
    );

    expect(screen.getByText(/Loading financial data/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Financial Reports')).toBeInTheDocument();
      expect(screen.getByText('$14,500.00')).toBeInTheDocument();
      expect(screen.getByText(/\$174,000\.00/)).toBeInTheDocument();
      expect(screen.getByText('82')).toBeInTheDocument();
      expect(screen.getByText('$3,250.00')).toBeInTheDocument();
      expect(screen.getByTestId('mock-invoice-list')).toBeInTheDocument();
    });
  });
});
