import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../auth/apiClient';
import InvoiceList from './finance/InvoiceList';
import QuotesList from './finance/QuotesList';
import PaymentCaptureModal from './finance/PaymentCaptureModal';
import ErpSyncDashboard from './finance/ErpSyncDashboard';
import DoNotKnockManager from './sales/DoNotKnockManager';
import { AgreementGenerator } from './sales/AgreementGenerator';

vi.mock('../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Admin Portal Finance & Sales Deep Branch Coverage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('InvoiceList', () => {
    it('renders empty state when no invoices exist', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);
      renderWithQuery(<InvoiceList />);
      expect(await screen.findByText('No invoices found.')).toBeInTheDocument();
    });

    it('renders paid & unpaid invoices, Unknown Client fallback, and marks unpaid invoice paid', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          { id: 'inv-11111111', createdAt: '2026-06-01T00:00:00Z', totalAmount: 250, status: 'unpaid', job: { customer: { name: 'Acme Corp' } } },
          { id: 'inv-22222222', createdAt: '2026-06-02T00:00:00Z', totalAmount: 100, status: 'paid', job: null },
        ],
      } as any);
      vi.mocked(apiClient.patch).mockResolvedValueOnce({ data: { ok: true } } as any);

      renderWithQuery(<InvoiceList />);
      await waitFor(() => {
        expect(screen.getByText('Acme Corp')).toBeInTheDocument();
        expect(screen.getByText('Unknown Client')).toBeInTheDocument();
        expect(screen.getByText('Paid')).toBeInTheDocument();
        expect(screen.getByText('Unpaid')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Mark as Paid/i }));
      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/finance/invoices/inv-11111111/status');
      });
    });
  });

  describe('QuotesList', () => {
    it('renders empty state when no quotes exist', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);
      renderWithQuery(<QuotesList />);
      expect(await screen.findByText(/No quotes found/i)).toBeInTheDocument();
    });

    it('renders draft, accepted, and rejected quotes and accepts draft quote', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          { id: 'q1', customer: { name: 'Alice' }, totalAmount: 300, status: 'draft', createdAt: '2026-06-01T00:00:00Z' },
          { id: 'q2', customer: null, totalAmount: 450, status: 'accepted', createdAt: '2026-06-02T00:00:00Z' },
          { id: 'q3', customer: { name: 'Bob' }, totalAmount: 200, status: 'rejected', createdAt: '2026-06-03T00:00:00Z' },
        ],
      } as any);
      vi.mocked(apiClient.patch).mockResolvedValueOnce({ data: { ok: true } } as any);

      renderWithQuery(<QuotesList />);
      await waitFor(() => {
        expect(screen.getByText('Unknown Customer')).toBeInTheDocument();
        expect(screen.getByText('ACCEPTED')).toBeInTheDocument();
        expect(screen.getByText('REJECTED')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Accept/i }));
      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/finance/quotes/q1/accept');
      });
    });
  });

  describe('PaymentCaptureModal', () => {
    it('edits amount & method, submits payment, and invokes onClose', async () => {
      const onClose = vi.fn();
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'pay-1' } } as any);

      renderWithQuery(
        <PaymentCaptureModal invoiceId="inv-1" customerId="c-1" amountOwed={125} onClose={onClose} />
      );

      fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '150.5' } });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ach' } });
      fireEvent.click(screen.getByRole('button', { name: /Charge \$150\.50/i }));

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/api/v1/finance/payments', {
          invoiceId: 'inv-1',
          customerId: 'c-1',
          amount: 150.5,
          method: 'ach',
        });
        expect(onClose).toHaveBeenCalled();
      });
    });
  });

  describe('ErpSyncDashboard', () => {
    it('triggers sync for Xero and NetSuite and displays success & failed logs', async () => {
      vi.mocked(apiClient.post)
        .mockResolvedValueOnce({
          data: { provider: 'xero', resourceType: 'invoice', resourceId: 'inv-1', status: 'success', syncTimestamp: '2026-06-01T10:00:00Z' },
        } as any)
        .mockResolvedValueOnce({
          data: { provider: 'netsuite', resourceType: 'payment', resourceId: 'pay-2', status: 'failed', syncTimestamp: '2026-06-01T10:05:00Z' },
        } as any);

      renderWithQuery(<ErpSyncDashboard />);
      expect(screen.getByText('No recent sync activity.')).toBeInTheDocument();

      const selects = screen.getAllByRole('combobox');
      fireEvent.change(selects[0], { target: { value: 'xero' } });
      fireEvent.change(selects[1], { target: { value: 'invoice' } });
      fireEvent.change(screen.getByPlaceholderText(/inv-12345/i), { target: { value: 'inv-1' } });
      fireEvent.click(screen.getByRole('button', { name: /Trigger Sync/i }));

      expect(await screen.findByText('SUCCESS')).toBeInTheDocument();

      fireEvent.change(selects[0], { target: { value: 'netsuite' } });
      fireEvent.change(selects[1], { target: { value: 'payment' } });
      fireEvent.change(screen.getByPlaceholderText(/inv-12345/i), { target: { value: 'pay-2' } });
      fireEvent.click(screen.getByRole('button', { name: /Trigger Sync/i }));

      expect(await screen.findByText('FAILED')).toBeInTheDocument();
    });
  });

  describe('DoNotKnockManager', () => {
    it('filters by search term, renders Never & date expiry, deletes record, and shows empty search state', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          { id: 'd1', address: '100 Quiet Ln', reason: 'HOA Rule', expiresAt: null, createdAt: '2026-05-01T00:00:00Z' },
          { id: 'd2', address: '200 Oak St', reason: 'Owner Request', expiresAt: '2027-01-01T00:00:00Z', createdAt: '2026-05-02T00:00:00Z' },
        ],
      } as any);
      vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: { ok: true } } as any);

      renderWithQuery(<DoNotKnockManager />);

      await waitFor(() => {
        expect(screen.getByText('100 Quiet Ln')).toBeInTheDocument();
        expect(screen.getByText('Never')).toBeInTheDocument();
      });

      const row1 = screen.getByText('100 Quiet Ln').closest('tr')!;
      fireEvent.click(row1.querySelector('button')!);
      await waitFor(() => {
        expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/sales/territories/dnk/d1');
      });

      const search = screen.getByPlaceholderText(/Search by address or reason/i);
      fireEvent.change(search, { target: { value: 'Owner Request' } });
      expect(screen.getByText('200 Oak St')).toBeInTheDocument();
      expect(screen.queryByText('100 Quiet Ln')).not.toBeInTheDocument();

      fireEvent.change(search, { target: { value: 'nonexistent-xyz' } });
      expect(screen.getByText(/No records found matching your search/i)).toBeInTheDocument();
    });
  });

  describe('AgreementGenerator', () => {
    it('submits agreement draft successfully and handles POST error', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(apiClient.post)
        .mockResolvedValueOnce({ data: { id: 'ag-1' } } as any)
        .mockRejectedValueOnce(new Error('server error'));

      const { container } = render(<AgreementGenerator />);
      const fillForm = () => {
        fireEvent.change(container.querySelector('input[name="customerId"]')!, { target: { value: 'c-1' } });
        fireEvent.change(container.querySelector('input[name="propertyId"]')!, { target: { value: 'p-1' } });
        fireEvent.change(container.querySelector('select[name="cadence"]')!, { target: { value: 'quarterly' } });
        fireEvent.change(container.querySelector('input[name="amount"]')!, { target: { value: '199' } });
        fireEvent.change(container.querySelector('input[name="startDate"]')!, { target: { value: '2026-07-01' } });
      };

      fillForm();
      fireEvent.click(screen.getByRole('button', { name: /Generate Agreement/i }));
      expect(await screen.findByText('Agreement draft generated successfully!')).toBeInTheDocument();
      expect(apiClient.post).toHaveBeenCalledWith('/api/v1/agreements', {
        customerId: 'c-1',
        propertyId: 'p-1',
        cadence: 'quarterly',
        amount: 199,
        startDate: '2026-07-01',
      });

      fillForm();
      fireEvent.click(screen.getByRole('button', { name: /Generate Agreement/i }));
      expect(await screen.findByText('Failed to generate agreement.')).toBeInTheDocument();
      errSpy.mockRestore();
    });
  });
});
