import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PaymentCaptureModal from './PaymentCaptureModal';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('PaymentCaptureModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits payment payload and invokes onClose on success', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'pay-1' } } as any);
    const onClose = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <PaymentCaptureModal
          invoiceId="inv-100"
          customerId="cust-50"
          amountOwed={175.5}
          onClose={onClose}
        />
      </QueryClientProvider>
    );

    expect(screen.getByText('Capture Payment')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Charge \$175\.50/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/api/v1/finance/payments', {
        invoiceId: 'inv-100',
        customerId: 'cust-50',
        amount: 175.5,
        method: 'credit_card',
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
