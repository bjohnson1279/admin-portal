import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const { mockRecurringApi, mockProfitabilityApi, mockCommercialApi, mockCatalogApi, mockInspectionApi, mockDeviceApi } = vi.hoisted(() => ({
  mockRecurringApi: vi.fn(),
  mockProfitabilityApi: vi.fn(),
  mockCommercialApi: vi.fn(),
  mockCatalogApi: vi.fn(),
  mockInspectionApi: vi.fn(),
  mockDeviceApi: vi.fn(),
}));

vi.mock('./recurring/recurringApi', () => ({
  recurringApi: mockRecurringApi,
  recurringToken: () => 'tok-1',
}));

vi.mock('./profitability/profitabilityApi', () => ({
  profitabilityApi: mockProfitabilityApi,
  profitabilityToken: () => 'tok-1',
  ProfitabilityError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

vi.mock('./commercial/commercialApi', () => ({
  commercialApi: mockCommercialApi,
  commercialToken: () => 'tok-1',
  CommercialError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

vi.mock('./catalog/catalogApi', () => ({
  catalogApi: mockCatalogApi,
  catalogToken: () => 'tok-1',
  CatalogError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

vi.mock('./inspections/inspectionApi', () => ({
  inspectionApi: mockInspectionApi,
  inspectionToken: () => 'tok-1',
  InspectionError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

vi.mock('./devices/deviceApi', () => ({
  deviceApi: mockDeviceApi,
  deviceToken: () => 'tok-1',
  DeviceError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

import RecurringWorkspace from './recurring/RecurringWorkspace';
import ProfitabilityWorkspace from './profitability/ProfitabilityWorkspace';
import CommercialWorkspace from './commercial/CommercialWorkspace';
import CatalogWorkspace from './catalog/CatalogWorkspace';
import InspectionWorkspace from './inspections/InspectionWorkspace';
import DeviceWorkspace from './devices/DeviceWorkspace';

describe('Admin Portal Enterprise Slice 3 UI controls', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('RecurringWorkspace: loads reconciliation summary and generates missing job from open exception', async () => {
    mockRecurringApi.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/settings') return { enabled: true, timezone: 'America/Denver', horizon: 30, lookback: 30, role: 'MANAGER' };
      if (path.startsWith('/?')) {
        return {
          items: [
            {
              id: 'exc-1',
              contract_id: 'sc-1',
              reason: 'missing_job',
              state: 'open',
              evidence: {},
              last_detected_at: '2026-11-30T10:00:00Z',
              context: { customer_name: 'Acme', property_address: '123 Main', cadence: 'MONTHLY' },
              occurrence: { nominal_date: '2026-12-01', timezone: 'America/Denver', match_state: 'missing' },
            },
          ],
          has_more: false,
        };
      }
      if (path === '/reconcile-summary') {
        return { open_exceptions: 1, resolved_exceptions: 4, total_occurrences: 10, matched_occurrences: 9, unmatched_occurrences: 1 };
      }
      if (path === '/exc-1') {
        return {
          id: 'exc-1',
          contract_id: 'sc-1',
          reason: 'missing_job',
          state: 'open',
          evidence: {},
          last_detected_at: '2026-11-30T10:00:00Z',
          events: [],
        };
      }
      if (path === '/exc-1/generate_missing_job' && body) {
        return { generated_job_id: 'job-rec-99', state: 'resolved' };
      }
      return {};
    });

    render(<RecurringWorkspace />);
    await waitFor(() => expect(screen.getByText('Load reconciliation summary')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Load reconciliation summary'));
    await waitFor(() => expect(screen.getByLabelText('Reconciliation summary')).toHaveTextContent('Open: 1 · Resolved: 4 · Matched visits: 9/10'));

    fireEvent.click(screen.getByText('Review Missing visit'));
    await waitFor(() => expect(screen.getByText('Generate missing job')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Generate missing job'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Generated recovery job job-rec-99 and resolved exception.'));
  });

  it('ProfitabilityWorkspace: loads Contract P&L & Net Margin analytics panel', async () => {
    mockProfitabilityApi.mockImplementation(async (path: string) => {
      if (path === '/settings') {
        return { enabled: true, currency: 'USD', timezone: 'America/Denver', policies: [{ id: 'p1', effective_from: '2025-01-01', revision: 1, hourly_rate: '45.00' }] };
      }
      if (path.startsWith('/?')) return { items: [], has_more: false };
      if (path === '/pnl') {
        return {
          currency: 'USD',
          total_revenue: '500.00',
          total_cost: '125.00',
          net_margin: '375.00',
          net_margin_pct: 75,
          contracts: [
            { contract_id: 'sc-1', cadence: 'MONTHLY', status: 'active', job_count: 2, revenue: '500.00', total_cost: '125.00', net_margin: '375.00', net_margin_pct: 75 },
          ],
        };
      }
      return {};
    });

    render(<ProfitabilityWorkspace />);
    await waitFor(() => expect(screen.getByText('Load contract P&L')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Load contract P&L'));
    await waitFor(() =>
      expect(screen.getByLabelText('Contract P&L analytics')).toHaveTextContent('Total revenue: USD 500.00 · Total cost: USD 125.00 · Net margin: USD 375.00 (75%)')
    );
  });

  it('CommercialWorkspace: loads consolidated billing statement and transfers active site', async () => {
    const acc1 = {
      id: 'acc-1',
      code: 'ACME',
      name: 'Acme Holdings',
      state: 'active',
      version: 1,
      owner_id: 'u-1',
      owner_name: 'Alice Manager',
      active_site_count: 1,
      ownership_review_count: 0,
      contact_review_count: 0,
    };
    const acc2 = {
      id: 'acc-2',
      code: 'BETA',
      name: 'Beta Corp',
      state: 'active',
      version: 1,
      owner_id: 'u-1',
      owner_name: 'Alice Manager',
      active_site_count: 0,
      ownership_review_count: 0,
      contact_review_count: 0,
    };
    const site1 = {
      id: 'site-1',
      code: 'HQ',
      name: 'Acme HQ',
      state: 'active',
      version: 1,
      property_id: 'prop-1',
      customer_id: 'cust-1',
      customer_name: 'Acme',
      property_address: '100 Main St',
      timezone: 'America/Denver',
      ownership_valid: true,
      dependencies: { active_contracts: 1 },
    };

    mockCommercialApi.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/settings') return { enabled: true, role: 'MANAGER' };
      if (path.startsWith('/?')) return { items: [acc1, acc2], has_more: false };
      if (path === '/acc-1') return acc1;
      if (path.startsWith('/acc-1/sites?')) return { items: [site1], has_more: false };
      if (path.startsWith('/acc-1/events?')) return { items: [], has_more: false };
      if (path.startsWith('/acc-1/contacts?')) return { items: [], has_more: false };
      if (path.startsWith('/options')) return { items: [], has_more: false };
      if (path === '/acc-1/billing-statement') {
        return {
          account_id: 'acc-1',
          account_code: 'ACME',
          account_name: 'Acme Holdings',
          invoice_count: 3,
          total_invoiced: '1200.00',
          total_paid: '900.00',
          total_outstanding: '300.00',
          sites: [
            {
              site_id: 'site-1',
              site_code: 'HQ',
              site_name: 'Acme HQ',
              property_id: 'prop-1',
              invoice_count: 3,
              total_invoiced: '1200.00',
              total_paid: '900.00',
              total_outstanding: '300.00',
            },
          ],
        };
      }
      if (path === '/acc-1/sites/site-1/transfer' && body) {
        return {
          source_account_id: 'acc-1',
          source_site_id: 'site-1',
          target_account_id: 'acc-2',
          target_site_id: 'site-2',
          property_id: 'prop-1',
          code: 'HQ',
        };
      }
      return {};
    });

    render(<CommercialWorkspace />);
    await waitFor(() => expect(screen.getByText('Review Acme Holdings')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Review Acme Holdings'));
    await waitFor(() => expect(screen.getByText('Load consolidated billing statement')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Load consolidated billing statement'));
    await waitFor(() =>
      expect(screen.getByLabelText('Consolidated billing statement')).toHaveTextContent(
        'Invoices: 3 · Invoiced: 1200.00 · Paid: 900.00 · Outstanding: 300.00'
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Acme HQ/ }));
    await waitFor(() => expect(screen.getByLabelText('Target commercial account')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Target commercial account'), { target: { value: 'acc-2' } });
    fireEvent.click(screen.getByText('Transfer site'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Transferred site to account acc-2 (new site site-2).')
    );
  });

  it('CatalogWorkspace: generates, lists, and publishes verified service reports', async () => {
    const draftReport = {
      id: 'rep-1',
      job_id: 'job-42',
      status: 'draft',
      verified_products: [{ code: 'P-1' }],
      chemical_applications: [{ product_name: 'Termidor', quantity: 2 }],
      unverified_warnings: [],
      signature_id: null,
      created_at: '2026-11-30T12:00:00Z',
      published_at: null,
    };

    mockCatalogApi.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/settings') return { enabled: true, role: 'MANAGER' };
      if (path.startsWith('/?')) return { items: [], has_more: false };
      if (path === '/options') return [];
      if (path === '/service-reports' && body) return draftReport;
      if (path.startsWith('/service-reports?')) return { reports: [draftReport] };
      if (path === '/service-reports/rep-1/publish' && body) {
        return { ...draftReport, status: 'published', published_at: '2026-11-30T12:05:00Z' };
      }
      return {};
    });

    render(<CatalogWorkspace mode="staff" />);
    await waitFor(() => expect(screen.getByLabelText('Job ID for service report')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Job ID for service report'), { target: { value: 'job-42' } });
    fireEvent.click(screen.getByText('Generate service report'));
    await waitFor(() =>
      expect(screen.getByLabelText('Verified service reports')).toHaveTextContent(
        'Report rep-1 · Job job-42 · Status: draft · 1 applications · 0 warnings'
      )
    );

    fireEvent.click(screen.getByText('Publish report'));
    await waitFor(() =>
      expect(screen.getByLabelText('Verified service reports')).toHaveTextContent('Status: published')
    );

    fireEvent.click(screen.getByText('Load service reports'));
    await waitFor(() => expect(mockCatalogApi).toHaveBeenCalledWith('/service-reports?job_id=job-42'));
  });

  it('InspectionWorkspace: lists proposals, records consent to create treatment job, and declines proposal', async () => {
    const inspection = {
      id: 'insp-1',
      job_id: 'job-1',
      customer_name: 'Acme',
      property_address: '100 Main St',
      state: 'reviewed',
      job_status: 'completed',
      revision: 1,
      version: 2,
      revisions: [{ revision: 1, findings: { summary: 'Termites', zones: [] }, submitted_at: '2026-11-30T10:00:00Z' }],
      attachments: [],
    };
    const p1 = { id: 'prop-1', recommended_service: 'Termite Barrier', estimated_amount: '850.00', notes: 'Full perimeter', status: 'proposed' };
    const p2 = { id: 'prop-2', recommended_service: 'Attic Fogging', estimated_amount: '300.00', notes: 'Optional', status: 'proposed' };

    mockInspectionApi.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/settings') return { enabled: true, role: 'MANAGER' };
      if (path.startsWith('/?')) return { items: [inspection], has_more: false };
      if (path === '/options') return [];
      if (path === '/insp-1') return inspection;
      if (path === '/insp-1/proposals') return { proposals: [p1, p2] };
      if (path === '/insp-1/record_consent' && body) {
        return { proposal: { ...p1, status: 'accepted', treatment_job_id: 'job-treat-77' }, treatment_job_id: 'job-treat-77' };
      }
      if (path === '/insp-1/decline_proposal' && body) {
        return { proposal: { ...p2, status: 'declined', decline_reason: 'Too pricey' } };
      }
      return {};
    });

    render(<InspectionWorkspace mode="staff" />);
    await waitFor(() => expect(screen.getByText(/100 Main St/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /100 Main St/ }));
    await waitFor(() => expect(screen.getByText('Load proposals')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Load proposals'));
    await waitFor(() => expect(screen.getByLabelText('Treatment proposals')).toHaveTextContent('Termite Barrier ($850.00)'));

    fireEvent.click(screen.getAllByText('Record consent')[0]);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Consent recorded; created draft treatment job job-treat-77.')
    );

    fireEvent.change(screen.getByLabelText('Decline reason'), { target: { value: 'Too pricey' } });
    fireEvent.click(screen.getByText('Decline proposal'));
    await waitFor(() => expect(screen.getByLabelText('Treatment proposals')).toHaveTextContent('Status: declined · Reason: Too pricey'));
  });

  it('DeviceWorkspace: scans QR code, assigns QR code, and loads visit readings history', async () => {
    const dev = {
      id: 'dev-1',
      label: 'BS-01',
      property_id: 'prop-1',
      property_address: '100 Main St',
      device_type: 'bait_station',
      lifecycle: 'installed',
      version: 1,
      location_version: 1,
      locations: [{ version: 1, zone: 'North Wall', description: 'Near door', reason: 'Init' }],
      events: [],
    };

    mockDeviceApi.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/settings') return { enabled: true, role: 'MANAGER' };
      if (path.startsWith('/?')) return { items: [dev], has_more: false };
      if (path === '/options') return { properties: [], equipment: [], jobs: [] };
      if (path === '/scan?qr_code=QR-01') return dev;
      if (path === '/dev-1/assign_qr' && body) return { ...dev, version: 2 };
      if (path === '/dev-1/readings') {
        return {
          device_id: 'dev-1',
          qr_code: 'QR-02',
          readings: [
            { id: 'r-1', activity_level: 'high', bait_consumed_pct: 60, condition: 'intact', action_taken: 'Replenished bait', recorded_at: '2026-11-30T10:00:00Z' },
          ],
          summary: { total_readings: 1, avg_bait_consumed_pct: 60, high_activity_count: 1 },
        };
      }
      return {};
    });

    render(<DeviceWorkspace mode="staff" />);
    await waitFor(() => expect(screen.getByLabelText('Scan QR code')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Scan QR code'), { target: { value: 'QR-01' } });
    fireEvent.click(screen.getByText('Scan QR'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Scanned QR code for BS-01.'));

    fireEvent.change(screen.getByLabelText('Assign QR code'), { target: { value: 'QR-02' } });
    fireEvent.click(screen.getByText('Assign QR'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Assigned QR code QR-02.'));

    fireEvent.click(screen.getByText('Load visit readings'));
    await waitFor(() =>
      expect(screen.getByLabelText('Device visit readings')).toHaveTextContent('Readings: 1 · Avg bait consumed: 60% · High activity: 1')
    );
  });
});
