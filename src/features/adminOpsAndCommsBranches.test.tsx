import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient, { apiFetch } from '../auth/apiClient';
import LiveChatInbox from './comms/LiveChatInbox';
import Dashboard from './dashboard/Dashboard';
import DispatchBoard from './dispatch/DispatchBoard';
import TimeTracker from './dispatch/TimeTracker';
import Customer360 from './customers/Customer360';

vi.mock('../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  apiFetch: vi.fn(),
}));

vi.mock('./jobs/useJobPage', () => ({
  useJobPage: vi.fn(),
  JobPageControls: () => <div data-testid="job-page-controls" />,
}));

vi.mock('./callbacks/CallbackWorkspace', () => ({
  default: () => <div data-testid="callback-workspace" />,
}));

vi.mock('./customers/PropertyPhotoTimeline', () => ({
  default: () => <div data-testid="photo-timeline" />,
}));

vi.mock('./analytics/PestRiskCard', () => ({
  default: () => <div data-testid="pest-risk-card" />,
}));

vi.mock('./customers/ActivityFeed', () => ({
  ActivityFeed: () => <div data-testid="activity-feed" />,
}));

import { useJobPage } from './jobs/useJobPage';

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Admin Portal Ops & Comms Deep Branch Coverage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  describe('LiveChatInbox', () => {
    it('renders empty inbox state when no conversations exist', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as any);
      renderWithProviders(<LiveChatInbox />);
      expect(await screen.findByText('No conversations found')).toBeInTheDocument();
      expect(screen.getByText(/Select a conversation from the left/i)).toBeInTheDocument();
    });

    it('filters by status & search, switches threads, resolves/reopens, applies canned response, and sends via Enter', async () => {
      const conv1 = {
        id: 'c1',
        tenantId: 't1',
        customerId: 'cust1',
        customer: { id: 'cust1', name: 'Alice Smith', email: 'alice@example.com' },
        status: 'WAITING_ON_AGENT',
        subject: 'Ants in kitchen',
        lastMessageAt: '2026-06-01T12:00:00Z',
        unreadCount: 2,
        messages: [
          { id: 'm1', senderType: 'CUSTOMER', senderName: 'Alice', messageText: 'Need help', isRead: false, createdAt: '2026-06-01T11:50:00Z' },
          { id: 'm2', senderType: 'CSR', messageText: 'On it!', isRead: true, createdAt: '' },
        ],
      };
      const conv2 = {
        id: 'c2',
        tenantId: 't1',
        customerId: 'cust2',
        customer: { id: 'cust2', name: 'Bob Jones' },
        status: 'RESOLVED',
        subject: 'Billing',
        lastMessageAt: '2026-06-01T10:00:00Z',
        unreadCount: 0,
        messages: [],
      };
      const conv3 = {
        id: 'c3',
        tenantId: 't1',
        customerId: 'cust3',
        customer: { id: 'cust3', name: 'Cara Lee' },
        status: 'WAITING_ON_CUSTOMER',
        subject: 'ETA',
        lastMessageAt: '2026-06-01T09:00:00Z',
      };
      const conv4 = {
        id: 'c4',
        tenantId: 't1',
        customerId: 'cust4',
        status: 'OPEN',
        lastMessageAt: '',
      };

      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url.includes('/canned-responses')) {
          return Promise.resolve({ data: [{ id: 'cr1', shortcut: '/eta', title: 'Tech ETA', category: 'OPS', content: 'Tech arrives in 15 min' }] } as any);
        }
        if (url.includes('/conversations/c1')) return Promise.resolve({ data: conv1 } as any);
        if (url.includes('/conversations/c2')) return Promise.resolve({ data: conv2 } as any);
        return Promise.resolve({ data: [conv1, conv2, conv3, conv4] } as any);
      });
      vi.mocked(apiClient.patch).mockResolvedValue({ data: { ok: true } } as any);
      vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'm-new' } } as any);

      renderWithProviders(<LiveChatInbox />);

      await waitFor(() => {
        expect(screen.getByText('Need help')).toBeInTheDocument();
        expect(screen.getByText('2 new')).toBeInTheDocument();
      });

      // Mark Resolved on conv1
      fireEvent.click(screen.getByRole('button', { name: /Mark Resolved/i }));
      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/comms/chat/conversations/c1', { status: 'RESOLVED' });
      });

      // Open Canned Responses dropdown, close with ✕, reopen, apply canned response, send via Enter
      fireEvent.click(screen.getByRole('button', { name: /Canned Responses/i }));
      fireEvent.click(screen.getByText('✕'));
      fireEvent.click(screen.getByRole('button', { name: /Canned Responses/i }));
      fireEvent.click(screen.getByText('Tech ETA'));

      const textarea = screen.getByPlaceholderText(/Type a response/i);
      expect(textarea).toHaveValue('Tech arrives in 15 min');
      fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith(
          '/api/v1/comms/chat/conversations/c1/messages',
          expect.objectContaining({ messageText: 'Tech arrives in 15 min' })
        );
      });

      // Switch to conv2 (RESOLVED) and click Reopen
      fireEvent.click(screen.getByText('Bob Jones'));
      await waitFor(() => {
        expect(screen.getByText(/No messages in this conversation yet/i)).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: /Reopen/i }));
      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/comms/chat/conversations/c2', { status: 'OPEN' });
      });

      // Filter buttons & search box
      fireEvent.click(screen.getByRole('button', { name: /Action Needed/i }));
      fireEvent.click(screen.getByRole('button', { name: /Waiting Customer/i }));
      fireEvent.click(screen.getByRole('button', { name: /^Resolved$/i }));
      fireEvent.click(screen.getByRole('button', { name: /All \(/i }));
      fireEvent.change(screen.getByPlaceholderText(/Search conversations/i), { target: { value: 'nomatch-xyz' } });
      expect(screen.getByText('No conversations found')).toBeInTheDocument();
    });
  });

  describe('Dashboard', () => {
    it('renders error state when dashboard fetch fails', async () => {
      vi.mocked(apiFetch).mockResolvedValueOnce({ ok: false } as any);
      renderWithProviders(<Dashboard />);
      expect(await screen.findByText('Error loading dashboard')).toBeInTheDocument();
    });

    it('exports reports (success + failure) and configures scheduled delivery', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const origCreate = URL.createObjectURL;
      const origRevoke = URL.revokeObjectURL;
      URL.createObjectURL = vi.fn(() => 'blob:dash');
      URL.revokeObjectURL = vi.fn();
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      vi.mocked(apiFetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            mrr: 12000,
            arr: 144000,
            totalCommissions: 1500,
            totalRevenue: 98000,
            activeContractsCount: 80,
            techLeaderboard: [{ name: 'Alex', count: 12 }],
            salesLeaderboard: [{ name: 'Sam', revenue: 40000 }],
          }),
        } as any)
        .mockResolvedValueOnce({ ok: true, blob: async () => new Blob(['csv']) } as any)
        .mockResolvedValueOnce({ ok: false } as any);

      renderWithProviders(<Dashboard />);
      expect(await screen.findByText('Executive Dashboard')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Schedule Delivery/i }));
      expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Monday at 8:00 AM'));

      fireEvent.click(screen.getByRole('button', { name: /CSV Jobs/i }));
      await waitFor(() => {
        expect(clickSpy).toHaveBeenCalled();
      });

      fireEvent.click(screen.getByRole('button', { name: /PDF Customers/i }));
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

  describe('DispatchBoard', () => {
    it('supports drag-and-drop between unassigned and technician columns, return_visit badge, and tech_updated event', async () => {
      vi.mocked(useJobPage).mockReturnValue({
        jobs: [
          { id: 'j1', status: 'draft', technicianId: null, customer: { name: 'Alice' }, property: { address: '1 Main' } },
          { id: 'j2', status: 'in_progress', technicianId: 'tech-1', purpose: 'return_visit', billingDisposition: 'under_warranty', scheduledStart: '2026-06-01T10:00:00Z' },
        ],
        isLoading: false,
      } as any);
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [{ id: 'tech-1', user: { email: 'marcus@example.com' } }],
      } as any);
      vi.mocked(apiClient.patch).mockResolvedValue({ data: { ok: true } } as any);

      renderWithProviders(<DispatchBoard />);

      await waitFor(() => {
        expect(screen.getByText('marcus')).toBeInTheDocument();
        expect(screen.getByText('Manage return visit')).toBeInTheDocument();
      });

      // Trigger tech_updated SSE window event
      window.dispatchEvent(new Event('tech_updated'));

      // Drag j1 and drop onto technician column -> status: 'scheduled'
      const card = screen.getByText('Alice').closest('[draggable]')!;
      const dataStore: Record<string, string> = {};
      const dt = {
        setData: (k: string, v: string) => { dataStore[k] = v; },
        getData: (k: string) => dataStore[k] || '',
      };
      fireEvent.dragStart(card, { dataTransfer: dt });

      const techCol = screen.getByText('marcus').closest('div.min-w-\\[320px\\]')!;
      fireEvent.dragOver(techCol, { dataTransfer: dt });
      fireEvent.drop(techCol, { dataTransfer: dt });

      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/jobs/j1', {
          technicianId: 'tech-1',
          status: 'scheduled',
        });
      });

      // Drop onto Unassigned column -> status: 'draft'
      const unassignedCol = screen.getByText('Unassigned').closest('div.min-w-\\[320px\\]')!;
      fireEvent.drop(unassignedCol, { dataTransfer: dt });
      await waitFor(() => {
        expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/jobs/j1', {
          technicianId: null,
          status: 'draft',
        });
      });
    });
  });

  describe('TimeTracker', () => {
    it('renders Available, En Route, and On Site cards and handles Clock In / Clock Out success & errors', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(useJobPage).mockReturnValue({
        jobs: [
          { id: 'j-sched', status: 'scheduled', technicianId: 't1', scheduledStart: '2026-06-15T10:00:00Z', property: { address: '10 Oak' } },
          { id: 'j-prog', status: 'in_progress', technicianId: 't2', actualArrival: '2026-06-15T09:00:00Z', property: { address: '20 Pine' } },
        ],
        isLoading: false,
      } as any);
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [
          { id: 't1', user: { email: 'driver@example.com' } },
          { id: 't2', user: { email: 'onsite@example.com' } },
          { id: 't3', user: { email: 'free@example.com' } },
        ],
      } as any);
      vi.mocked(apiClient.post)
        .mockResolvedValueOnce({ data: { ok: true } } as any)
        .mockRejectedValueOnce(new Error('clock-out failed'));

      renderWithProviders(<TimeTracker />);

      await waitFor(() => {
        expect(screen.getByText('En Route')).toBeInTheDocument();
        expect(screen.getByText('On Site')).toBeInTheDocument();
        expect(screen.getByText('Available')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Clock In/i }));
      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/api/v1/jobs/j-sched/clock-in', {}, expect.any(Object));
        expect(alertSpy).toHaveBeenCalledWith('Clocked In Successfully');
      });

      fireEvent.click(screen.getByRole('button', { name: /Clock Out/i }));
      await waitFor(() => {
        expect(errSpy).toHaveBeenCalled();
      });

      alertSpy.mockRestore();
      errSpy.mockRestore();
    });
  });

  describe('Customer360', () => {
    it('renders Customer not found when API returns null', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: null } as any);
      renderWithProviders(
        <Routes>
          <Route path="/customers/:id" element={<Customer360 />} />
        </Routes>,
        ['/customers/missing']
      );
      expect(await screen.findByText('Customer not found.')).toBeInTheDocument();
    });

    it('renders unified timeline with PHONE, EMAIL, SMS logs and pinned Internal Note', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          id: 'c-1',
          name: 'Jane Doe',
          user: { email: 'jane@example.com' },
          properties: [{ id: 'p-1', address: '123 Maple', city: 'Austin', state: 'TX', zipCode: '78701' }],
          contracts: [{ id: 'sc-1', cadence: 'Monthly', recurringAmount: 89 }],
          contactLogs: [
            { id: 'l1', channel: 'PHONE', direction: 'INBOUND', summary: 'Called office', chronologicalTimestamp: '2026-06-02T10:00:00Z' },
            { id: 'l2', channel: 'EMAIL', direction: 'OUTBOUND', summary: 'Sent invoice', chronologicalTimestamp: '2026-06-01T10:00:00Z', user: { email: 'csr@example.com' } },
            { id: 'l3', channel: 'SMS', direction: 'INBOUND', summary: 'Gate code 1234', chronologicalTimestamp: '2026-05-30T10:00:00Z' },
          ],
          internalNotes: [
            { id: 'n1', noteText: 'Dog in backyard', isPinned: true, createdAt: '2026-06-03T10:00:00Z', author: { email: 'mgr@example.com' } },
          ],
        },
      } as any);

      renderWithProviders(
        <Routes>
          <Route path="/customers/:id" element={<Customer360 />} />
        </Routes>,
        ['/customers/c-1']
      );

      await waitFor(() => {
        expect(screen.getByText('Jane Doe')).toBeInTheDocument();
        expect(screen.getByText('Dog in backyard')).toBeInTheDocument();
        expect(screen.getByText('Called office')).toBeInTheDocument();
        expect(screen.getByText('Sent invoice')).toBeInTheDocument();
        expect(screen.getByText('Gate code 1234')).toBeInTheDocument();
      });
    });
  });
});
