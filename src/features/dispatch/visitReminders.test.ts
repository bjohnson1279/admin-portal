import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from '../../auth/apiClient';
import { getVisitReminderSettings, saveVisitReminderSettings } from './visitReminders';
import { fetchProjectedVisits } from '../jobs/jobPages';

vi.mock('../../auth/apiClient', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

describe('visit calendar API client', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads and saves reminder settings', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { reminder_48h: true } });
    expect(await getVisitReminderSettings()).toEqual({ reminder_48h: true });
    expect(axios.get).toHaveBeenCalledWith('/api/v1/visit-calendar/settings', { signal: undefined });
    vi.mocked(axios.put).mockResolvedValueOnce({ data: { reminder_48h: false } });
    expect(await saveVisitReminderSettings({ reminder_48h: false })).toEqual({ reminder_48h: false });
    expect(axios.put).toHaveBeenCalledWith('/api/v1/visit-calendar/settings', { reminder_48h: false });
  });

  it('fetches projected visits for the visible range', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: [{ id: 'projected-c-1' }] });
    expect(await fetchProjectedVisits({ startStr: 'a', endStr: 'b' }, { customer_id: 'c' })).toEqual([{ id: 'projected-c-1' }]);
    expect(axios.get).toHaveBeenCalledWith('/api/v1/visit-calendar/projected', { params: { customer_id: 'c', from: 'a', through: 'b' }, signal: undefined });
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { not: 'an array' } });
    expect(await fetchProjectedVisits({ startStr: 'a', endStr: 'b' })).toEqual([]);
  });
});
