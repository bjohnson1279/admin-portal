import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const { mockApiFetch, mockAxiosGet, mockFetchCalendarPages } = vi.hoisted(() => ({
  mockApiFetch: vi.fn(),
  mockAxiosGet: vi.fn(),
  mockFetchCalendarPages: vi.fn(),
}));

vi.mock('../auth/apiClient', () => ({
  apiFetch: mockApiFetch,
  default: {
    get: mockAxiosGet,
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('./jobs/jobPages', () => ({
  fetchCalendarPages: mockFetchCalendarPages,
  fetchProjectedVisits: () => Promise.resolve([]),
}));
vi.mock('./dispatch/VisitReminderSettings', () => ({ default: () => null }));

let lastCalendarProps: any = null;
vi.mock('@fullcalendar/react', () => ({
  default: (props: any) => {
    lastCalendarProps = props;
    return <div data-testid="mock-fullcalendar">FullCalendar</div>;
  },
}));

vi.mock('@fullcalendar/react/daygrid', () => ({ default: {} }));
vi.mock('@fullcalendar/react/themes/classic', () => ({ default: {} }));

import DispatchRoutingMap from './dispatch/DispatchRoutingMap';
import MasterCalendar from './dispatch/MasterCalendar';
import StaffDirectory from './hr/StaffDirectory';
import OnboardingDashboard from './hr/OnboardingDashboard';
import { LaborCostDashboard } from './analytics/LaborCostDashboard';
import FinanceDashboard from './finance/FinanceDashboard';
import PropertyPhotoTimeline from './customers/PropertyPhotoTimeline';
import { ActivityFeed } from './customers/ActivityFeed';

function wrapQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Admin Portal remaining components deep branches', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    lastCalendarProps = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('DispatchRoutingMap: optimize routes guard, auto-schedule commit/cancel/error', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');

    mockApiFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) });
    render(<DispatchRoutingMap />);

    fireEvent.click(screen.getByText('Optimize Routes (OSRM)'));
    expect(screen.getByRole('alert')).toHaveTextContent(/At least 2 geocoded job stops/i);

    // Confirm = true -> commits schedule
    mockApiFetch
      .mockResolvedValueOnce({ ok: true, json: async () => [{ jobId: 'j1' }, { jobId: 'j2' }] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ committed: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) });
    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByText('Auto-Schedule Remaining Jobs'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Committed schedule for 2 jobs.'));

    // Confirm = false -> does not commit
    mockApiFetch.mockResolvedValueOnce({ ok: true, json: async () => [{ jobId: 'j3' }] });
    confirmSpy.mockReturnValueOnce(false);
    fireEvent.click(screen.getByText('Auto-Schedule Remaining Jobs'));
    await waitFor(() => expect(confirmSpy).toHaveBeenCalledTimes(2));

    // Error branch
    mockApiFetch.mockRejectedValueOnce(new Error('Network down'));
    fireEvent.click(screen.getByText('Auto-Schedule Remaining Jobs'));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Error auto-scheduling jobs.'));
  });

  it('MasterCalendar: loads pages, handles Error & non-Error failures, and eventClick', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<MasterCalendar />);
    expect(screen.getByTestId('mock-fullcalendar')).toBeInTheDocument();

    const success = vi.fn();
    const failure = vi.fn();
    mockFetchCalendarPages.mockResolvedValueOnce([
      { id: '1', title: 'Termite Check', start: '2026-11-28T10:00:00Z', end: '2026-11-28T11:00:00Z', status: 'SCHEDULED', color: '#3b82f6' },
    ]);
    lastCalendarProps.events({ startStr: '2026-11-01', endStr: '2026-11-30' }, success, failure);
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));

    // Error instance branch
    mockFetchCalendarPages.mockRejectedValueOnce(new Error('Calendar API down'));
    lastCalendarProps.events({ startStr: '2026-11-01', endStr: '2026-11-30' }, success, failure);
    await waitFor(() => expect(screen.getByText('Calendar API down')).toBeInTheDocument());
    expect(failure).toHaveBeenCalledTimes(1);

    // Non-Error rejection branch
    mockFetchCalendarPages.mockRejectedValueOnce('raw-failure');
    lastCalendarProps.events({ startStr: '2026-11-01', endStr: '2026-11-30' }, success, failure);
    await waitFor(() => expect(screen.getByText(/Failed to load calendar events/i)).toBeInTheDocument());

    // eventClick alert
    lastCalendarProps.eventClick({ event: { title: 'Termite Check', extendedProps: { status: 'SCHEDULED' } } });
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Termite Check'));
  });

  it('StaffDirectory & OnboardingDashboard: certifications, expired badge, sales commissions', async () => {
    mockAxiosGet.mockResolvedValueOnce({
      data: [
        {
          id: 'emp-1',
          email: 'alice@pestco.com',
          role: 'DOOR_TO_DOOR_SALES',
          certifications: [
            { id: 'c1', course: { title: 'Pest Safety' }, expiresAt: '2020-01-01T00:00:00Z' },
            { id: 'c2', course: null, expiresAt: '2099-01-01T00:00:00Z' },
          ],
          commissions: [{ amount: '125.50' }, { amount: '74.50' }],
        },
        {
          id: 'emp-2',
          email: 'bob@pestco.com',
          role: 'TECHNICIAN',
          certifications: [],
          commissions: [],
        },
      ],
    });

    wrapQuery(<StaffDirectory />);
    expect(screen.getByText(/Loading staff directory/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('alice')).toBeInTheDocument());
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Unknown Course')).toBeInTheDocument();
    expect(screen.getByText('$200.00')).toBeInTheDocument();
    expect(screen.getByText('No certifications on file.')).toBeInTheDocument();

    mockApiFetch
      .mockResolvedValueOnce({ ok: true, json: async () => [{ id: 'emp-1', email: 'john@pestco.com', role: 'TECHNICIAN' }] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ tasks: [{ id: 't-1', status: 'pending', title: 'Safety Quiz', documents: [] }] }) });
    render(<OnboardingDashboard />);
    expect(screen.getByText('Onboarding Dashboard')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('cell', { name: 'Safety Quiz' })).toBeInTheDocument());
  });

  it('LaborCostDashboard: empty state, populated cards, and HTTP error', async () => {
    // Populated
    mockApiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ technician: 'Tech Ray', totalOnSiteMinutes: 150, totalDriveMinutes: 45, jobsCount: 4 }],
    });
    const { unmount } = render(<LaborCostDashboard />);
    await waitFor(() => expect(screen.getByText('Tech Ray')).toBeInTheDocument());
    expect(screen.getByText('2.5 hrs')).toBeInTheDocument();
    expect(screen.getByText('0.8 hrs')).toBeInTheDocument();
    unmount();

    // Empty
    mockApiFetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
    const emptyRender = render(<LaborCostDashboard />);
    await waitFor(() => expect(screen.getByText(/No completed jobs/i)).toBeInTheDocument());
    emptyRender.unmount();

    // Error
    mockApiFetch.mockResolvedValueOnce({ ok: false });
    render(<LaborCostDashboard />);
    await waitFor(() => expect(screen.getByText(/Failed to fetch labor costs/i)).toBeInTheDocument());
  });

  it('FinanceDashboard, PropertyPhotoTimeline, and ActivityFeed', async () => {
    mockAxiosGet.mockImplementation((url: string) => {
      if (url.includes('/finance/report')) {
        return Promise.resolve({ data: { mrr: 12500, arr: 150000, activeContractsCount: 84, totalCommissions: 4200 } });
      }
      if (url.includes('/finance/invoices')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/properties/prop-1/photos')) {
        return Promise.resolve({
          data: [
            { id: 'p1', url: '/img/1.jpg', caption: 'Front Porch', uploaded_at: '2026-11-20T12:00:00Z' },
            { id: 'p2', url: '/img/2.jpg', caption: 'Garage', uploadedAt: '2026-11-21T12:00:00Z' },
          ],
        });
      }
      if (url.includes('/properties/prop-err/photos')) {
        return Promise.reject(new Error('photo err'));
      }
      return Promise.resolve({ data: [] });
    });

    wrapQuery(<FinanceDashboard />);
    await waitFor(() => expect(screen.getByText('$12,500.00')).toBeInTheDocument());
    expect(screen.getByText('84')).toBeInTheDocument();

    const { container } = render(<PropertyPhotoTimeline propertyId="prop-empty" address="999 Empty Rd" />);
    await waitFor(() => expect(container.firstChild).toBeNull());

    render(<PropertyPhotoTimeline propertyId="prop-1" address="123 Oak St" />);
    await waitFor(() => expect(screen.getByText('Photos - 123 Oak St')).toBeInTheDocument());
    expect(screen.getByText('Front Porch')).toBeInTheDocument();

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<PropertyPhotoTimeline propertyId="prop-err" address="Err St" />);
    await waitFor(() => expect(errSpy).toHaveBeenCalled());

    mockApiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { id: '1', action: 'UPDATE', entityType: 'Customer', entityId: 'cust-999', actorRole: 'DISPATCHER', newValues: { status: 'ACTIVE' }, createdAt: '2026-11-28T10:00:00Z' },
      ],
    });
    render(<ActivityFeed entityId="cust-999" />);
    await waitFor(() => expect(screen.getByText('Activity & Audit Trail')).toBeInTheDocument());
    expect(screen.getByText('DISPATCHER')).toBeInTheDocument();
  });
});
