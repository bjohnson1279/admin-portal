import { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MasterCalendar from './MasterCalendar';
import { fetchCalendarPages } from '../jobs/jobPages';

vi.mock('@fullcalendar/react', () => ({
  default: ({ events }: any) => {
    useEffect(() => {
      if (typeof events === 'function') {
        events({ startStr: '2026-11-01', endStr: '2026-12-01' }, () => {}, () => {});
      }
    }, [events]);
    return <div data-testid="mock-fullcalendar">Calendar Widget</div>;
  },
}));
vi.mock('@fullcalendar/daygrid', () => ({ default: {} }));
vi.mock('../jobs/jobPages', () => ({
  fetchCalendarPages: vi.fn(),
}));

describe('MasterCalendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders schedule header, status legend, and invokes fetchCalendarPages', async () => {
    vi.mocked(fetchCalendarPages).mockResolvedValueOnce([]);

    render(<MasterCalendar />);

    expect(screen.getByText('Master Schedule')).toBeInTheDocument();
    expect(screen.getByText('Draft/Scheduled')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByTestId('mock-fullcalendar')).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchCalendarPages).toHaveBeenCalled();
    });
  });
});
