import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient, { apiFetch } from '../auth/apiClient';
import LiveMap from './dispatch/LiveMap';
import ReportBuilder from './analytics/ReportBuilder';
import ChurnRiskDashboard from './customers/ChurnRiskDashboard';

vi.mock('../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
  apiFetch: vi.fn(),
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Admin Portal Dispatch, ReportBuilder & ChurnRisk Deep Branches', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('LiveMap', () => {
    it('renders active/inactive technicians, En Route & No Signal badges, and handles emergency dispatch success & error', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          { id: 't1', status: 'active', currentLocationLat: 30.26, currentLocationLng: -97.74, user: { firstName: 'Marcus', lastName: 'Rivera' } },
          { id: 't2', status: 'offline', currentLocationLat: null, currentLocationLng: null, user: { firstName: 'Sara', lastName: 'Chen' } },
        ],
      } as any);
      vi.mocked(apiClient.post)
        .mockResolvedValueOnce({ data: { message: 'Dispatched Marcus' } } as any)
        .mockRejectedValueOnce({ response: { data: { error: 'No nearby tech' } } });

      renderWithQuery(<LiveMap />);

      await waitFor(() => {
        expect(screen.getByText('En Route')).toBeInTheDocument();
        expect(screen.getByText('No Signal')).toBeInTheDocument();
      });

      const propInput = screen.getByPlaceholderText(/Enter Property ID/i);
      fireEvent.change(propInput, { target: { value: 'prop-911' } });
      fireEvent.click(screen.getByRole('button', { name: /Dispatch Nearest Tech/i }));

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith('Success: Dispatched Marcus');
      });

      fireEvent.change(propInput, { target: { value: 'prop-912' } });
      fireEvent.click(screen.getByRole('button', { name: /Dispatch Nearest Tech/i }));

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith('Error: No nearby tech');
      });

      alertSpy.mockRestore();
    });
  });

  describe('ReportBuilder', () => {
    it('switches report types and formats, exports PDF, and handles failed export alert', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const origCreate = URL.createObjectURL;
      const origRevoke = URL.revokeObjectURL;
      URL.createObjectURL = vi.fn(() => 'blob:rep');
      URL.revokeObjectURL = vi.fn();
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      vi.mocked(apiFetch)
        .mockResolvedValueOnce({ ok: true, blob: async () => new Blob(['%PDF']) } as any)
        .mockResolvedValueOnce({ ok: false } as any);

      render(<ReportBuilder />);

      fireEvent.click(screen.getByText('productivity'));
      fireEvent.click(screen.getByText('chemicals'));
      fireEvent.click(screen.getByLabelText(/PDF \(Document\)/i));

      fireEvent.click(screen.getByRole('button', { name: /Download Report/i }));
      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith(
          '/api/v1/analytics/reports/export?type=chemicals&format=pdf',
          expect.any(Object)
        );
        expect(clickSpy).toHaveBeenCalled();
      });

      fireEvent.click(screen.getByRole('button', { name: /Download Report/i }));
      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith('Failed to generate report');
      });

      clickSpy.mockRestore();
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      alertSpy.mockRestore();
      errSpy.mockRestore();
    });
  });

  describe('ChurnRiskDashboard', () => {
    it('renders offline fallback High/Medium/Low risks, empty live state, and unknown default risk level', async () => {
      vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('offline'));
      renderWithQuery(<ChurnRiskDashboard />);
      await waitFor(() => {
        expect(screen.getByText('Acme Corp')).toBeInTheDocument();
        expect(screen.getByText('Globex Inc')).toBeInTheDocument();
        expect(screen.getByText('Initech')).toBeInTheDocument();
      });

      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);
      renderWithQuery(<ChurnRiskDashboard />);
      expect(await screen.findByText('No churn risk data available.')).toBeInTheDocument();

      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: [{ id: 'x1', customerName: 'Unknown Co', healthScore: 60, riskLevel: 'Unknown', factors: [] }],
      } as any);
      renderWithQuery(<ChurnRiskDashboard />);
      expect(await screen.findByText('Unknown Risk')).toBeInTheDocument();
    });
  });
});
