import { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MasterCalendar from './MasterCalendar';
import { fetchCalendarPages, fetchProjectedVisits } from '../jobs/jobPages';

const calendar = vi.hoisted(() => ({ success: vi.fn(), failure: vi.fn() }));
vi.mock('@fullcalendar/react', () => ({
  default: ({ events }: any) => {
    useEffect(() => {
      if (typeof events === 'function') {
        events({ startStr: '2026-11-01', endStr: '2026-12-01' }, calendar.success, calendar.failure);
      }
    }, [events]);
    return <div data-testid="mock-fullcalendar">Calendar Widget</div>;
  },
}));
vi.mock('@fullcalendar/react/daygrid', () => ({ default: {} }));
vi.mock('@fullcalendar/react/themes/classic', () => ({ default: {} }));
vi.mock('../jobs/jobPages', () => ({
  fetchCalendarPages: vi.fn(),
  fetchProjectedVisits: vi.fn(),
}));
vi.mock('./VisitReminderSettings', () => ({ default: () => <div data-testid="reminder-settings" /> }));

describe('MasterCalendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders schedule header, status legend, and invokes fetchCalendarPages', async () => {
    vi.mocked(fetchCalendarPages).mockResolvedValueOnce([]);
    vi.mocked(fetchProjectedVisits).mockResolvedValueOnce([]);

    render(<MasterCalendar />);

    expect(screen.getByText('Master Schedule')).toBeInTheDocument();
    expect(screen.getByText('Draft/Scheduled')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('Projected')).toBeInTheDocument();
    expect(screen.getByTestId('mock-fullcalendar')).toBeInTheDocument();
    expect(screen.getByTestId('reminder-settings')).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchCalendarPages).toHaveBeenCalled();
    });
  });

  it('shows booked and projected visits together', async () => {
    vi.mocked(fetchCalendarPages).mockResolvedValueOnce([{ id: 'j-1', status: 'scheduled' }]);
    vi.mocked(fetchProjectedVisits).mockResolvedValueOnce([{ id: 'projected-c-1', status: 'projected' }]);
    render(<MasterCalendar />);
    await waitFor(() => expect(calendar.success).toHaveBeenCalledWith([{ id: 'j-1', status: 'scheduled' }, { id: 'projected-c-1', status: 'projected' }]));
    expect(fetchProjectedVisits).toHaveBeenCalledWith({ startStr: '2026-11-01', endStr: '2026-12-01' }, {}, expect.any(AbortSignal));
  });

  it('still shows booked visits when projections fail', async () => {
    vi.mocked(fetchCalendarPages).mockResolvedValueOnce([{ id: 'j-1', status: 'scheduled' }]);
    vi.mocked(fetchProjectedVisits).mockRejectedValueOnce(new Error('down'));
    render(<MasterCalendar />);
    await waitFor(() => expect(calendar.success).toHaveBeenCalledWith([{ id: 'j-1', status: 'scheduled' }]));
    expect(screen.queryByText('down')).not.toBeInTheDocument();
  });

  it('reports a failure to load booked visits', async () => {
    vi.mocked(fetchCalendarPages).mockRejectedValueOnce(new Error('The calendar could not load its next page. Please refresh.'));
    vi.mocked(fetchProjectedVisits).mockResolvedValueOnce([]);
    render(<MasterCalendar />);
    expect(await screen.findByText('The calendar could not load its next page. Please refresh.')).toBeInTheDocument();
    expect(calendar.failure).toHaveBeenCalled();
  });
});
