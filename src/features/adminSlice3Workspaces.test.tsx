import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const { mockRecurringApi, mockProfitabilityApi } = vi.hoisted(() => ({
  mockRecurringApi: vi.fn(),
  mockProfitabilityApi: vi.fn(),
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

import RecurringWorkspace from './recurring/RecurringWorkspace';
import ProfitabilityWorkspace from './profitability/ProfitabilityWorkspace';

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
});
