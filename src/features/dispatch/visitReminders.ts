import axios from '../../auth/apiClient';

// Feature #24: tenant switches for visit reminders. Reminders honor the #19 opt-outs
// and SMS quiet hours; the rules live in the shared queue_visit_reminders() SQL.
export interface VisitReminderSettings {
  reminder_48h: boolean;
  reminder_same_day: boolean;
  completed_notice: boolean;
  timezone: string;
  last_7_days: { reminder_48h: number; reminder_same_day: number; completed_notice: number; not_reachable: number };
}
export type ReminderSwitch = 'reminder_48h' | 'reminder_same_day' | 'completed_notice';

export async function getVisitReminderSettings(signal?: AbortSignal): Promise<VisitReminderSettings> {
  return (await axios.get('/api/v1/visit-calendar/settings', { signal })).data;
}
export async function saveVisitReminderSettings(change: Partial<Record<ReminderSwitch, boolean>>): Promise<VisitReminderSettings> {
  return (await axios.put('/api/v1/visit-calendar/settings', change)).data;
}
