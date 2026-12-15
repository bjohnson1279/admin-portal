import { useEffect, useState } from 'react';
import { getVisitReminderSettings, saveVisitReminderSettings, ReminderSwitch, VisitReminderSettings as Settings } from './visitReminders';

const SWITCHES: { key: ReminderSwitch; label: string; hint: string }[] = [
  { key: 'reminder_48h', label: '48-hour reminder', hint: 'Sent 24 to 48 hours before a visit.' },
  { key: 'reminder_same_day', label: 'Same-day reminder', hint: 'Sent from 7:00 AM on the day of a visit.' },
  { key: 'completed_notice', label: 'Service completed notice', hint: 'Sent when a technician completes a visit.' },
];

const errorText = (error: any, fallback: string) => error?.response?.data?.error || fallback;

/** Managers switch customer visit reminders on or off. Other roles see nothing. */
export default function VisitReminderSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<ReminderSwitch | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getVisitReminderSettings(controller.signal).then(setSettings).catch(() => {
      // Only managers may read the settings; hide the panel for everyone else.
    });
    return () => controller.abort();
  }, []);

  if (!settings) return null;

  const toggle = async (key: ReminderSwitch) => {
    setSaving(key);
    setError(null);
    try {
      setSettings(await saveVisitReminderSettings({ [key]: !settings[key] }));
    } catch (e) {
      setError(errorText(e, 'Could not save the reminder setting. Please try again.'));
    } finally {
      setSaving(null);
    }
  };

  const week = settings.last_7_days;
  return (
    <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-200" aria-labelledby="visit-reminders-heading">
      <h3 id="visit-reminders-heading" className="text-lg font-semibold text-gray-800">Customer visit reminders</h3>
      <p className="text-sm text-gray-500 mb-4">
        Sent by SMS and email to customers who have not opted out. Texts wait for the end of a customer's quiet hours. Times are in {settings.timezone}.
      </p>
      {error && <p role="alert" className="text-sm text-red-700 mb-2">{error}</p>}
      <ul className="space-y-3">
        {SWITCHES.map(({ key, label, hint }) => (
          <li key={key} className="flex items-start gap-3">
            <input
              id={`visit-${key}`}
              type="checkbox"
              className="mt-1"
              checked={settings[key]}
              disabled={saving !== null}
              onChange={() => void toggle(key)}
            />
            <label htmlFor={`visit-${key}`}>
              <span className="font-medium text-gray-800">{label}</span>
              <span className="block text-sm text-gray-500">{hint} {week[key]} queued in the last 7 days.</span>
            </label>
          </li>
        ))}
      </ul>
      {week.not_reachable > 0 && (
        <p className="text-sm text-amber-700 mt-3">{week.not_reachable} notices this week were skipped because the customer opted out of every channel or has no contact on file.</p>
      )}
    </section>
  );
}
