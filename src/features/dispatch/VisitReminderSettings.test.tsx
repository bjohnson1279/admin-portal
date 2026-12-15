import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import VisitReminderSettings from './VisitReminderSettings';
import { getVisitReminderSettings, saveVisitReminderSettings } from './visitReminders';

vi.mock('./visitReminders', () => ({ getVisitReminderSettings: vi.fn(), saveVisitReminderSettings: vi.fn() }));

const settings = {
  reminder_48h: true,
  reminder_same_day: false,
  completed_notice: false,
  timezone: 'America/Denver',
  last_7_days: { reminder_48h: 12, reminder_same_day: 0, completed_notice: 0, not_reachable: 2 },
};

describe('VisitReminderSettings', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the switches and weekly counts to managers', async () => {
    vi.mocked(getVisitReminderSettings).mockResolvedValueOnce(settings);
    render(<VisitReminderSettings />);
    expect(await screen.findByText('Customer visit reminders')).toBeInTheDocument();
    expect(screen.getByLabelText(/48-hour reminder/)).toBeChecked();
    expect(screen.getByLabelText(/Same-day reminder/)).not.toBeChecked();
    expect(screen.getByLabelText(/Service completed notice/)).not.toBeChecked();
    expect(screen.getByText(/12 queued in the last 7 days/)).toBeInTheDocument();
    expect(screen.getByText(/2 notices this week were skipped/)).toBeInTheDocument();
    expect(screen.getByText(/America\/Denver/)).toBeInTheDocument();
  });

  it('saves a toggled switch', async () => {
    vi.mocked(getVisitReminderSettings).mockResolvedValueOnce(settings);
    vi.mocked(saveVisitReminderSettings).mockResolvedValueOnce({ ...settings, reminder_same_day: true, last_7_days: { ...settings.last_7_days, not_reachable: 0 } });
    render(<VisitReminderSettings />);
    fireEvent.click(await screen.findByLabelText(/Same-day reminder/));
    await waitFor(() => expect(screen.getByLabelText(/Same-day reminder/)).toBeChecked());
    expect(saveVisitReminderSettings).toHaveBeenCalledWith({ reminder_same_day: true });
    expect(screen.queryByText(/were skipped/)).not.toBeInTheDocument();
  });

  it('shows the server message when a save fails', async () => {
    vi.mocked(getVisitReminderSettings).mockResolvedValueOnce(settings);
    vi.mocked(saveVisitReminderSettings).mockRejectedValueOnce({ response: { data: { error: 'Only managers can change visit reminders' } } });
    render(<VisitReminderSettings />);
    fireEvent.click(await screen.findByLabelText(/48-hour reminder/));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only managers can change visit reminders');
    expect(screen.getByLabelText(/48-hour reminder/)).toBeChecked();
  });

  it('falls back to a generic message', async () => {
    vi.mocked(getVisitReminderSettings).mockResolvedValueOnce(settings);
    vi.mocked(saveVisitReminderSettings).mockRejectedValueOnce(new Error('network'));
    render(<VisitReminderSettings />);
    fireEvent.click(await screen.findByLabelText(/48-hour reminder/));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the reminder setting');
  });

  it('renders nothing for roles that cannot read the settings', async () => {
    vi.mocked(getVisitReminderSettings).mockRejectedValueOnce({ response: { status: 403 } });
    const { container } = render(<VisitReminderSettings />);
    await waitFor(() => expect(getVisitReminderSettings).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
