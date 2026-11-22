import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Customer360 from './Customer360';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('./PropertyPhotoTimeline', () => ({
  default: () => <div data-testid="photo-timeline" />,
}));
vi.mock('../analytics/PestRiskCard', () => ({
  default: () => <div data-testid="pest-risk-card" />,
}));
vi.mock('./ActivityFeed', () => ({
  ActivityFeed: () => <div data-testid="activity-feed" />,
}));
vi.mock('../callbacks/CallbackWorkspace', () => ({
  default: () => <div data-testid="callback-workspace" />,
}));

describe('Customer360', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders customer details, unified communication timeline, and properties', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        id: 'cust-1',
        name: 'Alice Wonder',
        user: { email: 'alice@example.com' },
        contactLogs: [
          {
            id: 'log-1',
            channel: 'PHONE',
            direction: 'INBOUND',
            summary: 'Requested earlier arrival',
            chronologicalTimestamp: '2026-11-20T10:00:00Z',
            user: { email: 'csr@example.com' },
          },
        ],
        internalNotes: [
          {
            id: 'note-1',
            noteText: 'Gate code is 1234',
            isPinned: true,
            createdAt: '2026-11-21T09:00:00Z',
            author: { email: 'mgr@example.com' },
          },
        ],
        properties: [{ id: 'prop-1', address: '123 Main St', city: 'Austin', state: 'TX', zipCode: '78701' }],
        contracts: [{ id: 'sc-1', cadence: 'MONTHLY', recurringAmount: 149, status: 'active' }],
      },
    } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/customers/cust-1']}>
          <Routes>
            <Route path="/customers/:id" element={<Customer360 />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Alice Wonder')).toBeInTheDocument();
      expect(screen.getByText('alice@example.com')).toBeInTheDocument();
      expect(screen.getByText('Requested earlier arrival')).toBeInTheDocument();
      expect(screen.getByText('Gate code is 1234')).toBeInTheDocument();
      expect(screen.getByTestId('activity-feed')).toBeInTheDocument();
    });
  });
});
