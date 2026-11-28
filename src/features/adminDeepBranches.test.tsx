import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../auth/apiClient';
import PestRiskCard from './analytics/PestRiskCard';
import NpsDashboard from './analytics/NpsDashboard';
import CampaignManager from './marketing/CampaignManager';
import TerritoryManager from './sales/TerritoryManager';
import InventoryDashboard from './inventory/InventoryDashboard';

vi.mock('../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Admin Portal Deep Interactive Branch Coverage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('PestRiskCard', () => {
    it('falls back to offline prediction on GET error, recalculates, and triggers upsell alert', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('offline'));
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { success: true } } as any);

      renderWithQuery(<PestRiskCard propertyId="prop-1" address="100 Main St" />);

      await waitFor(() => {
        expect(screen.getByText('HIGH RISK')).toBeInTheDocument();
        expect(screen.getByText('78%')).toBeInTheDocument();
        expect(screen.getByText('Subterranean Termites')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Draft Addendum/i }));
      expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Subterranean Termites'));

      fireEvent.click(screen.getByTitle('Recalculate AI Pest Risk'));
      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/api/v1/analytics/pest-risk/recalculate');
      });

      alertSpy.mockRestore();
    });

    it.each([
      ['CRITICAL', 92],
      ['MEDIUM', 55],
      ['LOW', 25],
    ] as const)('renders %s risk styling without upsell card when omitted', async (level, score) => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          propertyId: 'prop-2',
          address: '200 Oak',
          lat: 30,
          lng: -97,
          overallRiskScore: score,
          riskLevel: level,
          primaryTargetPest: 'Ants',
          resurgenceProbability: score,
          daysToProjectedResurgence: 20,
          weatherRiskFactor: 1.1,
          chemicalDecayFactor: 0.9,
          seasonalVector: 'SPRING',
          recommendedTreatment: 'Routine booster',
          factors: {
            daysSinceLastTreatment: 30,
            lastChemicalUsed: 'Bifen',
            weatherConditionSummary: 'Mild',
            propertyVulnerability: 'Low',
          },
        },
      } as any);

      renderWithQuery(<PestRiskCard propertyId="prop-2" address="200 Oak" />);
      expect(await screen.findByText(`${level} RISK`)).toBeInTheDocument();
      expect(screen.queryByText(/AI Upsell Opportunity/i)).not.toBeInTheDocument();
    });
  });

  describe('NpsDashboard', () => {
    it('falls back to mock NPS data on GET error', async () => {
      vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('offline'));
      render(<NpsDashboard />);
      await waitFor(() => {
        expect(screen.getByText('42')).toBeInTheDocument();
        expect(screen.getByText('Marcus Rivera')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });
    });

    it('renders negative NPS, empty leaderboard, empty feedback, and positive >=50 NPS', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          npsScore: -15,
          avgScore: 5.2,
          total: 0,
          promoters: 0,
          passives: 0,
          detractors: 0,
          technicianScores: [],
          recentFeedback: [],
        },
      } as any);

      render(<NpsDashboard />);
      await waitFor(() => {
        expect(screen.getByText('-15')).toBeInTheDocument();
        expect(screen.getByText(/No technician-level data yet/i)).toBeInTheDocument();
        expect(screen.getByText(/No feedback with comments yet/i)).toBeInTheDocument();
      });
    });

    it('renders high NPS (>=50) and null-score feedback badge', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          npsScore: 68,
          avgScore: 9.1,
          total: 10,
          promoters: 8,
          passives: 1,
          detractors: 1,
          technicianScores: [{ technicianId: 't1', name: 'Low Tech', avgScore: 6.2, count: 4 }],
          recentFeedback: [
            { score: null, comments: 'No score given', customerName: 'Alex', technicianName: null, respondedAt: '2026-06-01T00:00:00Z' },
          ],
        },
      } as any);

      render(<NpsDashboard />);
      await waitFor(() => {
        expect(screen.getByText('68')).toBeInTheDocument();
        expect(screen.getByText('Low Tech')).toBeInTheDocument();
        expect(screen.getByText('Alex')).toBeInTheDocument();
      });
    });
  });

  describe('CampaignManager', () => {
    it('shows empty state, toggles form, cancels, and submits a new campaign', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as any);
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'camp-1' } } as any);

      renderWithQuery(<CampaignManager />);
      expect(await screen.findByText(/No campaigns found/i)).toBeInTheDocument();

      // Open and cancel
      fireEvent.click(screen.getByRole('button', { name: /New Campaign/i }));
      expect(screen.getByText('Create New Campaign')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
      expect(screen.queryByText('Create New Campaign')).not.toBeInTheDocument();

      // Open, fill all inputs, and submit
      fireEvent.click(screen.getByRole('button', { name: /New Campaign/i }));
      fireEvent.change(screen.getByLabelText(/Campaign Name/i), { target: { value: 'Fall Termite Push' } });
      fireEvent.change(screen.getByLabelText(/Budget/i), { target: { value: '1500' } });
      fireEvent.change(screen.getByLabelText(/Start Date/i), { target: { value: '2026-09-01' } });
      fireEvent.change(screen.getByLabelText(/End Date/i), { target: { value: '2026-10-01' } });
      fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/api/v1/marketing/campaigns', {
          name: 'Fall Termite Push',
          budget: '1500',
          startDate: '2026-09-01',
          endDate: '2026-10-01',
        });
      });
    });

    it('renders active and draft campaigns including missing startDate/budget fallbacks', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: [
          { id: 'c1', name: 'Spring Blast', status: 'active', startDate: '2026-04-01', budget: 900 },
          { id: 'c2', name: 'Draft Promo', status: 'draft', startDate: null, budget: null },
        ],
      } as any);

      renderWithQuery(<CampaignManager />);
      await waitFor(() => {
        expect(screen.getByText('Spring Blast')).toBeInTheDocument();
        expect(screen.getByText('Draft Promo')).toBeInTheDocument();
        expect(screen.getByText('No start date')).toBeInTheDocument();
      });
    });
  });

  describe('TerritoryManager', () => {
    it('renders empty state when no territories exist', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);
      renderWithQuery(<TerritoryManager />);
      expect(await screen.findByText(/No territories found/i)).toBeInTheDocument();
    });

    it('supports inline editing, canceling, saving PUT, and deleting DELETE', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          {
            id: 't1',
            name: 'North Zone',
            description: 'North',
            assignedRepId: 'rep-1',
            assignedRep: { email: 'rep@example.com', name: 'Rep One' },
            color: '#22c55e',
            quotaTarget: 5000,
            isActive: true,
          },
          {
            id: 't2',
            name: 'South Zone',
            description: null,
            assignedRepId: null,
            color: '#ef4444',
            quotaTarget: 2000,
            isActive: false,
          },
        ],
      } as any);
      vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { ok: true } } as any);
      vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: { ok: true } } as any);

      renderWithQuery(<TerritoryManager />);

      await waitFor(() => {
        expect(screen.getByText('North Zone')).toBeInTheDocument();
        expect(screen.getByText('Unassigned')).toBeInTheDocument();
        expect(screen.getByText('Inactive')).toBeInTheDocument();
      });

      // Row 1 buttons: [Edit, Delete]
      const row1 = screen.getByText('North Zone').closest('tr')!;
      const row1Buttons = row1.querySelectorAll('button');
      fireEvent.click(row1Buttons[0]); // Edit

      // Cancel edit
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
      expect(screen.queryByRole('button', { name: /Save/i })).not.toBeInTheDocument();

      // Re-open edit, modify fields, and save
      fireEvent.click(row1.querySelectorAll('button')[0]);
      const textInputs = row1.querySelectorAll('input');
      fireEvent.change(textInputs[0], { target: { value: 'North Zone v2' } });
      fireEvent.change(textInputs[1], { target: { value: '#112233' } });
      fireEvent.change(textInputs[2], { target: { value: 'rep-2' } });
      fireEvent.change(textInputs[3], { target: { value: '7500' } });
      fireEvent.change(row1.querySelector('select')!, { target: { value: 'false' } });
      fireEvent.click(screen.getByRole('button', { name: /Save/i }));

      await waitFor(() => {
        expect(apiClient.put).toHaveBeenCalledWith(
          '/api/v1/sales/territories/t1',
          expect.objectContaining({ name: 'North Zone v2', quotaTarget: 7500, isActive: false })
        );
      });

      // Delete row 2
      const row2 = screen.getByText('South Zone').closest('tr')!;
      fireEvent.click(row2.querySelectorAll('button')[1]);
      await waitFor(() => {
        expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/sales/territories/t2');
      });
    });
  });

  describe('InventoryDashboard', () => {
    it('handles low-stock PO drafting, EPA compliance filters, Clear Filters, and CSV export', async () => {
      const origCreateObjectURL = URL.createObjectURL;
      URL.createObjectURL = vi.fn(() => 'blob:mock-epa');
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url.includes('/inventory/items')) {
          return Promise.resolve({
            data: [
              { id: 'i1', name: 'Termidor SC', sku: 'TRM-1', quantity: 2, minimumThreshold: 5, location: 'Bay A' },
              { id: 'i2', name: 'Bifen IT', sku: 'BIF-2', quantity: 20, minimumThreshold: 5 },
            ],
          } as any);
        }
        if (url.includes('/inventory/purchase-orders')) {
          return Promise.resolve({
            data: [
              { id: 'po1', quantity: 10, status: 'draft', createdAt: '2026-06-01T00:00:00Z', item: { name: 'Termidor SC' } },
              { id: 'po2', quantity: 5, status: 'received', createdAt: '2026-05-20T00:00:00Z', item: null },
            ],
          } as any);
        }
        if (url.includes('/inventory/epa-report')) {
          return Promise.resolve({
            data: {
              totalApplications: 2,
              summary: [
                { chemicalName: 'Termidor SC', epaRegistrationNo: '7969-210', totalQuantity: 4.5, unit: 'oz', applicationCount: 2, targetPests: ['Termites', 'Ants'] },
              ],
              records: [
                { id: 'r1', appliedAt: '2026-06-01', chemicalName: 'Termidor SC', epaRegistrationNo: '7969-210', quantityUsed: 4.5, unit: 'oz', targetPests: ['Termites'], jobId: 'j1', technicianId: 'tech1', notes: 'Perimeter' },
              ],
            },
          } as any);
        }
        return Promise.resolve({ data: [] } as any);
      });
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'po-new' } } as any);

      renderWithQuery(<InventoryDashboard />);

      await waitFor(() => {
        expect(screen.getByText('Low Stock Alert')).toBeInTheDocument();
        expect(screen.getByText('Unknown Item')).toBeInTheDocument();
      });

      // Draft PO -> Cancel -> Draft PO -> Confirm Draft
      fireEvent.click(screen.getByRole('button', { name: /Draft PO/i }));
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
      fireEvent.click(screen.getByRole('button', { name: /Draft PO/i }));
      fireEvent.click(screen.getByRole('button', { name: /Confirm Draft/i }));

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/api/v1/inventory/purchase-orders', { itemId: 'i1', quantity: 10 });
      });

      // Switch to EPA Compliance tab
      fireEvent.click(screen.getByRole('button', { name: /EPA Compliance/i }));
      await waitFor(() => {
        expect(screen.getByText('7969-210')).toBeInTheDocument();
        expect(screen.getByText('Termites')).toBeInTheDocument();
      });

      // Set filters & clear
      const dateInputs = document.querySelectorAll('input[type="date"]');
      fireEvent.change(dateInputs[0], { target: { value: '2026-01-01' } });
      fireEvent.change(dateInputs[1], { target: { value: '2026-12-31' } });
      fireEvent.change(screen.getByPlaceholderText(/Bifenthrin/i), { target: { value: 'Termidor' } });
      fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));

      // Export CSV
      fireEvent.click(screen.getByRole('button', { name: /Export EPA CSV/i }));
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();

      // Switch back to Warehouse Stock tab
      fireEvent.click(screen.getByRole('button', { name: /Warehouse Stock/i }));
      expect(screen.getByText('Current Stock')).toBeInTheDocument();

      clickSpy.mockRestore();
      URL.createObjectURL = origCreateObjectURL;
    });
  });
});
