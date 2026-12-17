import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CallbackWorkspace from './CallbackWorkspace';
import { callbackApi } from './callbackApi';

vi.mock('./callbackApi', () => ({ callbackApi: vi.fn(), watchCallbacks: vi.fn().mockResolvedValue(undefined) }));
const api = vi.mocked(callbackApi);

const visit = { id: 'visit-1', job_id: 'job-1', sequence: 1, job_status: 'scheduled', scheduled_start: '2026-10-05T15:00:00Z', summary: 'Treated perimeter', labor_minutes: 30, cost_complete: true, total_cost: 12.5 };
const base = {
  id: 'case-1', property_id: 'property-1', customer_id: 'customer-1', property_address: '123 Main', customer_name: 'Client',
  pest_code: 'ants', description: 'Ants returned', preferred_availability: 'Mornings', state: 'submitted', coverage: 'manual_review',
  coverage_reason: 'Outside window', version: 4, reported_at: '2026-10-01', response_due_at: '2026-10-02',
  visits: [] as typeof visit[], attachments: [] as { id: string; name: string }[],
  events: [{ id: 'event-1', action: 'customer_reported', customer_message: 'We will review this', created_at: '2026-10-01' }],
};
type Case = typeof base & Record<string, unknown>;
let cases: Case[] = [];
let settings = { enabled: true, role: 'MANAGER' };
let report: Record<string, number | null> = { eligible_source_jobs: 20, source_jobs_with_callback: 3, total_cases: 4, unlinked_cases: 1, average_first_response_hours: 2.25, average_resolution_hours: 30, additional_visits: 2 };
let failing: Record<string, string> = {};

beforeEach(() => {
  cases = [];
  settings = { enabled: true, role: 'MANAGER' };
  report = { eligible_source_jobs: 20, source_jobs_with_callback: 3, total_cases: 4, unlinked_cases: 1, average_first_response_hours: 2.25, average_resolution_hours: 30, additional_visits: 2 };
  failing = {};
  api.mockReset();
  api.mockImplementation(async (path: string, body?: unknown) => {
    const key = path.startsWith('/?') ? '/?' : path;
    if (failing[key]) throw new Error(failing[key]);
    if (body) return { ...base, id: 'case-1' } as never;
    if (path.startsWith('/?')) return { items: cases } as never;
    if (path === '/options') return {
      properties: [{ id: 'property-1', address: '123 Main', customer_id: 'customer-1', customer_name: 'Client' }],
      jobs: [{ id: 'job-src', property_id: 'property-1', completed_at: '2026-09-01T12:00:00Z' }],
      technicians: [{ id: 'tech-1', name: 'Tess Tech' }],
      quotes: [{ id: 'quote-abcdef12', property_id: 'property-1', total_amount: 75 }],
    } as never;
    if (path === '/settings') return settings as never;
    if (path === '/policies') return [{ id: 'policy-1', name: 'Standard', version: 2 }] as never;
    if (path === '/report') return report as never;
    if (path === '/case-1/attachments/att-1') return { media_type: 'image/png', data: 'aGk=' } as never;
    throw new Error('Unexpected request ' + path);
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState({}, '', '/'); });

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openCase = async () => fireEvent.click(await screen.findByRole('button', { name: /123 Main/ }));
const sent = (path: string, body: object) => waitFor(() => expect(api).toHaveBeenCalledWith(path, expect.objectContaining(body)));

describe('callback workspace staff flows', () => {
  it('shows 90-day metrics and lets a manager pause new requests', async () => {
    render(<CallbackWorkspace mode="staff" />);
    expect(await screen.findByText(/Callback rate: 15.0%/)).toBeTruthy();
    expect(screen.getByText(/Average response: 2.3 hours · Average resolution: 30.0 hours/)).toBeTruthy();
    fireEvent.click(screen.getByText('Pause new requests'));
    await sent('/settings', { enabled: false });
    expect(await screen.findByText('Saved.')).toBeTruthy();
  });

  it('explains empty metrics and a paused intake', async () => {
    settings = { enabled: false, role: 'MANAGER' };
    report = { eligible_source_jobs: 0, source_jobs_with_callback: 0, total_cases: 0, unlinked_cases: 0, average_first_response_hours: null, average_resolution_hours: null, additional_visits: 0 };
    render(<CallbackWorkspace mode="staff" />);
    expect(await screen.findByText(/No eligible visits/)).toBeTruthy();
    expect(screen.getByText(/Average response: Not recorded · Average resolution: Not recorded/)).toBeTruthy();
    expect(screen.getByText(/New service requests are currently paused/)).toBeTruthy();
    expect(screen.queryByText('Report a problem after service')).toBeNull();
    expect(screen.getByText('Enable new requests')).toBeTruthy();
  });

  it('reads the job filter from the URL and pages through results', async () => {
    window.history.replaceState({}, '', '/?job_id=job-9');
    cases = Array.from({ length: 25 }, (_, n) => ({ ...base, id: `case-${n}` }));
    render(<CallbackWorkspace mode="staff" />);
    expect(await screen.findAllByText('Multiple requests for this property in this view')).toHaveLength(25);
    expect(api).toHaveBeenCalledWith(expect.stringContaining('job_id=job-9'));
    fireEvent.click(screen.getByText('Next'));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining('offset=25')));
    fireEvent.click(await screen.findByText('Previous'));
    fireEvent.change(await screen.findByLabelText('Filter by status'), { target: { value: 'triage' } });
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining('state=triage')));
    fireEvent.click(await screen.findByText('Refresh'));
  });

  it('shows load and refresh failures', async () => {
    failing['/options'] = 'Callbacks unavailable';
    render(<CallbackWorkspace mode="staff" />);
    expect(await screen.findByText('Callbacks unavailable')).toBeTruthy();
  });

  it('triages a case: coverage, paid quote, decision and cancellation', async () => {
    cases = [{ ...base, attachments: [{ id: 'att-1', name: 'ants.png' }], source_visit: { id: 'job-src', applications: [{ id: 'app-1', chemical_name: 'Bifenthrin', quantity_used: 2, unit: 'oz', applied_at: '2026-09-01' }] } }];
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    expect(screen.getByText(/Coverage: manual review — Outside window/)).toBeTruthy();
    expect(screen.getByText(/Bifenthrin: 2 oz/)).toBeTruthy();
    expect(screen.getByText('Preferred availability: Mornings')).toBeTruthy();
    expect(screen.getByText('We will review this')).toBeTruthy();

    change('Confirm source visit', 'job-src');
    fireEvent.click(screen.getByText('Assess coverage'));
    await sent('/case-1/assess-coverage', { version: 4, source_job_id: 'job-src' });

    change('Internal decision reason', 'Within warranty');
    change('Explanation to customer', 'We will return');
    change('Return visit billing', 'quoted_paid');
    change('Sent quote', 'quote-abcdef12');
    change('New return-service quote amount ($)', '80');
    fireEvent.click(screen.getByText('Send return-service quote'));
    await sent('/case-1/quotes', { total_amount: 80 });

    change('Internal decision reason', 'Within warranty');
    change('Explanation to customer', 'We will return');
    fireEvent.click(screen.getByText('Approve return service'));
    await sent('/case-1/decision', { decision: 'approve', reason: 'Within warranty', customer_message: 'We will return' });

    change('Cancellation reason', 'Duplicate');
    fireEvent.click(screen.getByText('Cancel request'));
    await sent('/case-1/cancel', { reason: 'Duplicate' });
  });

  it('opens a stored photo and reports photo errors', async () => {
    const createObjectURL = vi.fn(() => 'blob:photo');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    cases = [{ ...base, attachments: [{ id: 'att-1', name: 'ants.png' }, { id: 'att-2', name: 'missing.png' }] }];
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    fireEvent.click(screen.getByText('ants.png'));
    await waitFor(() => expect(open).toHaveBeenCalledWith('blob:photo', '_blank', 'noopener'));
    fireEvent.click(screen.getByText('missing.png'));
    expect(await screen.findByText(/Unexpected request/)).toBeTruthy();
  });

  it('rejects unsupported photos and uploads a PNG', async () => {
    cases = [base];
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    const input = screen.getByLabelText('Add photo (JPEG or PNG, up to 1 MB)');
    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } });
    expect(await screen.findByText('Choose a JPEG or PNG up to 1 MB.')).toBeTruthy();
    fireEvent.change(input, { target: { files: [new File(['png'], 'ants.png', { type: 'image/png' })] } });
    await sent('/case-1/attachments', { name: 'ants.png', media_type: 'image/png', data: expect.any(String) });
  });

  it('schedules, resolves and reopens cases', async () => {
    cases = [{ ...base, state: 'approved' }];
    const { unmount } = render(<CallbackWorkspace mode="staff" />);
    await openCase();
    change('Return visit date and time', '2026-10-05T09:00');
    change('Technician (optional; can assign in dispatch)', 'tech-1');
    fireEvent.click(screen.getByText('Schedule return visit'));
    await sent('/case-1/visits', { technician_id: 'tech-1', scheduled_start: expect.any(String), request_key: expect.any(String) });
    unmount();

    cases = [{ ...base, state: 'awaiting_review' }];
    const second = render(<CallbackWorkspace mode="staff" />);
    await openCase();
    change('Resolution category', 'treated');
    change('Resolution summary', 'Ants gone');
    change('Resolution explanation to customer', 'All set');
    fireEvent.click(screen.getByText('Resolve case'));
    await sent('/case-1/resolution', { resolution_code: 'treated', summary: 'Ants gone', customer_message: 'All set' });
    second.unmount();

    cases = [{ ...base, state: 'resolved' }];
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    expect(screen.queryByText('Cancel request')).toBeNull();
    change('Reason to reopen', 'Ants are back');
    fireEvent.click(screen.getByText('Reopen case'));
    await sent('/case-1/reopen', { reason: 'Ants are back' });
  });

  it('manages a return visit: assignment, cancellation and verified cost', async () => {
    cases = [{ ...base, state: 'scheduled', visits: [{ ...visit, cost_complete: false, labor_minutes: null as unknown as number }] }];
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    expect(screen.getByText(/Labor: Not recorded. Cost estimate incomplete/)).toBeTruthy();
    change('Assign return visit technician', 'tech-1');
    change('Reschedule visit (optional)', '2026-10-06T10:00');
    fireEvent.click(screen.getByText('Update assignment and schedule'));
    await sent('/case-1/visit-update', { operation: 'schedule', technician_id: 'tech-1', job_id: 'job-1' });
    change('Reason to cancel this visit', 'Customer away');
    fireEvent.click(screen.getByText('Cancel visit; keep case open'));
    await sent('/case-1/visit-update', { operation: 'cancel', reason: 'Customer away' });
    change('Verified material cost ($)', '14.5');
    fireEvent.click(screen.getByText('Save cost'));
    await sent('/case-1/visit-cost', { job_id: 'job-1', material_cost: 14.5 });
  });

  it('administers warranty policies', async () => {
    render(<CallbackWorkspace mode="staff" />);
    fireEvent.click(await screen.findByText('Warranty policy administration'));
    change('Contract date time zone (for example America/Denver)', 'America/Denver');
    fireEvent.click(screen.getByText('Save time zone'));
    await sent('/settings', { timezone: 'America/Denver' });
    change('Hourly labor cost ($, applied to future visits)', '45');
    fireEvent.click(screen.getByText('Save labor rate'));
    await sent('/settings', { hourly_labor_rate: 45 });
    change('Policy name', 'Standard');
    change('Version', '3');
    change('Reporting window in days from source visit completion', '30');
    change('Covered pests (comma separated)', 'Ants, Spiders,');
    fireEvent.click(screen.getByText('Create immutable policy version'));
    await sent('/policies', { name: 'Standard', version: 3, reporting_window_days: 30, covered_pests: ['ants', 'spiders'], exclusions: '' });
    change('Policy version', 'policy-1');
    change('Assign to', 'job');
    change('Contract or job ID', 'job-7');
    fireEvent.click(screen.getByText('Assign policy'));
    await sent('/policies/assign', { policy_id: 'policy-1', kind: 'job', target_id: 'job-7' });
  });

  it('shows the server error when an action fails', async () => {
    cases = [base];
    api.mockImplementationOnce(async () => { throw new Error('first load'); });
    render(<CallbackWorkspace mode="staff" />);
    expect(await screen.findByText('first load')).toBeTruthy();
    cleanup();
    render(<CallbackWorkspace mode="staff" />);
    await openCase();
    const original = api.getMockImplementation()!;
    api.mockImplementation(async (path, body) => { if (body) throw new Error('Version conflict'); return original(path, body); });
    change('Cancellation reason', 'Duplicate');
    fireEvent.click(screen.getByText('Cancel request'));
    expect(await screen.findByText('Version conflict')).toBeTruthy();
  });
});

describe('callback workspace technician flows', () => {
  const scheduled = () => [{ ...base, state: 'scheduled', visits: [visit] }];

  it('starts the assigned visit and submits the outcome online', async () => {
    cases = scheduled();
    settings = { enabled: true, role: 'TECHNICIAN' };
    render(<CallbackWorkspace mode="technician" jobId="job-1" />);
    await openCase();
    expect(screen.queryByText('Report a problem after service')).toBeNull();
    expect(screen.getByText(/Internal cost: \$12.50/)).toBeTruthy();
    fireEvent.click(screen.getByText('Start return visit'));
    await sent('/case-1/visit-update', { operation: 'start', job_id: 'job-1' });
    change('Inspection findings', 'No activity');
    change('Visit outcome', 'follow_up_required');
    change('Work performed and next steps', 'Re-check in 2 weeks');
    fireEvent.click(screen.getByText('Submit outcome for review'));
    await sent('/case-1/outcome', { job_id: 'job-1', findings: 'No activity', follow_up: true, request_key: expect.any(String) });
  });

  it('queues the outcome on the device while offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    cases = scheduled();
    settings = { enabled: true, role: 'TECHNICIAN' };
    const queueOutcome = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Device storage full'));
    render(<CallbackWorkspace mode="technician" jobId="job-1" queueOutcome={queueOutcome} />);
    expect(await screen.findByText(/Offline: showing the last loaded case data/)).toBeTruthy();
    await openCase();
    change('Inspection findings', 'Ants near door');
    change('Visit outcome', 'treated');
    change('Work performed and next steps', 'Baited');
    fireEvent.click(screen.getByText('Submit outcome for review'));
    expect(await screen.findByText(/Outcome saved on this device/)).toBeTruthy();
    expect(queueOutcome).toHaveBeenCalledWith('case-1', expect.objectContaining({ resolution_code: 'treated', follow_up: false }));
    fireEvent.click(screen.getByText('Submit outcome for review'));
    expect(await screen.findByText('Device storage full')).toBeTruthy();
  });

  it('ignores an outcome for a case without the assigned visit', async () => {
    cases = [{ ...base, state: 'in_service', visits: [{ ...visit, job_id: 'job-other' }] }];
    settings = { enabled: true, role: 'TECHNICIAN' };
    render(<CallbackWorkspace mode="technician" jobId="job-1" />);
    await openCase();
    change('Inspection findings', 'x');
    change('Visit outcome', 'treated');
    change('Work performed and next steps', 'y');
    fireEvent.click(screen.getByText('Submit outcome for review'));
    await new Promise(r => setTimeout(r, 20));
    expect(api).not.toHaveBeenCalledWith('/case-1/outcome', expect.anything());
  });
});
