import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { beforeEach, afterEach, it, expect, vi, describe } from 'vitest';
import SafetyWorkspace from './SafetyWorkspace';
import { safetyApi, itemKey, logsToCsv, SafetyError } from './safetyApi';
import type { SafetyLog } from './safetyApi';
import { catalogApi } from '../catalog/catalogApi';

let mockToken: string | null = 'mgr-token';
vi.mock('./safetyApi', async () => {
  const actual = await vi.importActual<typeof import('./safetyApi')>('./safetyApi');
  return { ...actual, safetyApi: vi.fn(), safetyToken: () => mockToken };
});
vi.mock('../catalog/catalogApi', () => ({ catalogApi: vi.fn() }));

const api = vi.mocked(safetyApi);
const catalog = vi.mocked(catalogApi);

const checklist = {
  id: 'c-1',
  name: 'Pesticide PPE',
  regulation: 'EPA WPS',
  scope: 'pesticide' as const,
  items: [{ key: 'gloves', label: 'Gloves on', required: true }],
  requires_ppe_photo: true,
  active: true,
  version: 2,
};
const log: SafetyLog = {
  id: 'log-1',
  job_id: 'job-1',
  technician_email: 'tech@test',
  submitted_by: 'u-1',
  customer_name: 'Client',
  property_address: '100 Oak Ave',
  products: [{ id: 'p-1', code: 'TERMIDOR', trade_name: 'Termidor SC', category: 'pesticide', identifier_value: '7969-210' }],
  checklists: [{ id: 'c-1', name: 'Pesticide PPE', version: 2, items: checklist.items }],
  responses: { 'c-1': { gloves: true } },
  has_ppe_photo: true,
  notes: '=cmd()',
  submitted_at: '2026-12-14T10:00:00Z',
};
const summary = {
  from: '2026-11-14T00:00:00Z',
  to: '2026-12-14T00:00:00Z',
  required: true,
  active_checklists: 1,
  jobs_started: 4,
  jobs_compliant: 3,
  compliance_rate: 75,
  logs_submitted: 3,
  logs_with_ppe_photo: 2,
  by_technician: [{ technician_id: 't-1', technician_email: 'tech@test', jobs_started: 4, jobs_compliant: 3 }, { technician_id: null, technician_email: null, jobs_started: 0, jobs_compliant: 0 }],
  by_checklist: [{ checklist_id: 'c-1', name: 'Pesticide PPE', logs: 3 }],
  noncompliant_jobs: [{ job_id: 'job-9', technician_id: 't-1', actual_arrival: '2026-12-01T08:00:00Z' }],
};
const products = [{ id: 'p-1', code: 'TERMIDOR', versions: [{ revision: 1, status: 'active', version: 1, data: { trade_name: 'Termidor SC' }, documents: [] }], events: [] }];

beforeEach(() => {
  mockToken = 'mgr-token';
  api.mockReset();
  catalog.mockReset();
  catalog.mockResolvedValue({ items: products } as any);
  api.mockImplementation(async (path: string, body?: any) => {
    if (body !== undefined) return { ...checklist, ...body, id: body.id || 'c-new', version: body.id ? 3 : 1 } as any;
    if (path.startsWith('/checklists')) return [checklist] as any;
    if (path.startsWith('/summary')) return summary as any;
    if (path.startsWith('/logs/')) return { ...log, ppe_photo_data_url: 'data:image/png;base64,AAA' } as any;
    if (path.startsWith('/logs')) return { items: [log], has_more: true } as any;
    throw new Error('unexpected ' + path);
  });
});
afterEach(cleanup);

it('asks for sign-in without a session', () => {
  mockToken = null;
  render(<SafetyWorkspace />);
  expect(screen.getByText(/Sign in through your organization/)).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
});

it('shows the compliance summary, technicians and audit trail', async () => {
  render(<SafetyWorkspace />);
  expect(await screen.findByText('75%')).toBeTruthy();
  expect(screen.getByText(/1 job\(s\) started without a safety log/)).toBeTruthy();
  expect(within(screen.getByRole('table', { name: 'Compliance by technician' })).getByText('Unassigned')).toBeTruthy();
  expect(screen.getByText(/Showing the newest 500 logs/)).toBeTruthy();
  expect(screen.getByText('Client, 100 Oak Ave')).toBeTruthy();
  expect(api.mock.calls.some(([p]) => String(p).startsWith('/logs?') && String(p).includes('limit=500'))).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'View photo' }));
  expect(await screen.findByAltText('PPE photo for job job-1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByAltText('PPE photo for job job-1')).toBeNull();
});

it('warns when nothing is gated and handles empty data', async () => {
  api.mockImplementation(async (path: string) => {
    if (path.startsWith('/checklists')) return [] as any;
    if (path.startsWith('/summary')) return { ...summary, required: false, compliance_rate: null, by_technician: [], noncompliant_jobs: [] } as any;
    return { items: [], has_more: false } as any;
  });
  catalog.mockRejectedValueOnce(new Error('catalog disabled'));
  render(<SafetyWorkspace />);
  expect(await screen.findByText(/jobs can start without a safety log/)).toBeTruthy();
  expect(screen.getByText('—')).toBeTruthy();
  expect(screen.getByText('No checklists yet.')).toBeTruthy();
  expect(screen.getByText('No safety logs in this range.')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Export audit CSV' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'New checklist' }));
  fireEvent.change(screen.getByLabelText(/Applies to/), { target: { value: 'product' } });
  expect(screen.getByText(/Enable the product catalog/)).toBeTruthy();
});

it('creates a checklist from a starter template', async () => {
  render(<SafetyWorkspace />);
  await screen.findByText('75%');
  fireEvent.click(screen.getByRole('button', { name: 'Start from: Pesticide application PPE' }));
  fireEvent.change(screen.getByLabelText('Item 1'), { target: { value: 'Read the label, then the SDS' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove item 6' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
  fireEvent.change(screen.getByLabelText('Item 6'), { target: { value: 'Respirator fit-checked!' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save checklist' }));
  await screen.findByText('Saved "Pesticide application PPE" (version 1).');
  const [path, body] = api.mock.calls.find(([, b]) => b !== undefined)!;
  expect(path).toBe('/checklists');
  expect(body).toMatchObject({ name: 'Pesticide application PPE', scope: 'pesticide', requires_ppe_photo: true, active: true });
  expect((body as any).items.map((i: any) => i.key)).toEqual(['label_read', 'gloves', 'eye_protection', 'long_sleeves', 'spill_kit', 'respirator_fit_checked']);
  expect((body as any).catalog_product_id).toBeUndefined();
});

it('edits a checklist with optimistic versioning and product scope', async () => {
  render(<SafetyWorkspace />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Pesticide PPE' }));
  expect(screen.getByText('Edit checklist (v2)')).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/Applies to/), { target: { value: 'product' } });
  const save = screen.getByRole('button', { name: 'Save checklist' }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/Catalog product/), { target: { value: 'p-1' } });
  fireEvent.click(screen.getByLabelText(/Require a PPE photo/));
  fireEvent.click(screen.getByLabelText(/^Active/));
  fireEvent.click(screen.getAllByLabelText(/Required/)[0]);
  fireEvent.change(screen.getByLabelText(/^Regulation/), { target: { value: ' EPA label ' } });
  fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Termidor only' } });
  fireEvent.click(save);
  await screen.findByText('Saved "Pesticide PPE" (version 3).');
  const [path, body] = api.mock.calls.find(([, b]) => b !== undefined)!;
  expect(path).toBe('/checklists/c-1');
  expect(body).toMatchObject({ id: 'c-1', version: 2, scope: 'product', catalog_product_id: 'p-1', requires_ppe_photo: false, active: false, regulation: 'EPA label', description: 'Termidor only' });
  expect((body as any).items).toEqual([{ key: 'gloves', label: 'Gloves on', required: false }]);
  expect(screen.getByText(/Jobs using one product: Termidor SC \(TERMIDOR\)/)).toBeTruthy();
});

it('shows server errors and cancels drafts', async () => {
  render(<SafetyWorkspace />);
  await screen.findByText('75%');
  api.mockRejectedValueOnce(new SafetyError(409, 'Checklist changed; reload'));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Pesticide PPE' }));
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Renamed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save checklist' }));
  expect(await screen.findByText('Checklist changed; reload')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText(/Edit checklist/)).toBeNull();
  api.mockRejectedValueOnce('odd');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(await screen.findByText('Safety request failed')).toBeTruthy();
});

it('refreshes for a new date range and exports CSV', async () => {
  const createObjectURL = vi.fn(() => 'blob:x');
  const revokeObjectURL = vi.fn();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  render(<SafetyWorkspace />);
  await screen.findByText('75%');
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(api.mock.calls.filter(([p]) => String(p).startsWith('/summary')).length).toBe(2));
  const last = String(api.mock.calls.filter(([p]) => String(p).startsWith('/summary')).at(-1)![0]);
  expect(last).toContain('from=2026-12-01');
  expect(last).not.toContain('to=');
  fireEvent.click(screen.getByRole('button', { name: 'Export audit CSV' }));
  expect(createObjectURL).toHaveBeenCalled();
  expect(click).toHaveBeenCalled();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:x');
  click.mockRestore();
});

describe('safetyApi helpers', () => {
  it('builds unique item keys', () => {
    const taken = new Set(['gloves']);
    expect(itemKey('Gloves', taken)).toBe('gloves_2');
    expect(itemKey('!!!', new Set())).toBe('item');
    expect(itemKey('Eye  protection (ANSI Z87)', new Set())).toBe('eye_protection_ansi_z87');
  });

  it('exports an audit CSV that is safe to open in a spreadsheet', () => {
    const csv = logsToCsv([log, { ...log, id: 'log-2', products: [], has_ppe_photo: false, notes: null, technician_email: null, responses: {} }]);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('"PPE photo"');
    expect(lines[1]).toContain('"Termidor SC (TERMIDOR)"');
    expect(lines[1]).toContain('"7969-210"');
    expect(lines[1]).toContain('"Pesticide PPE: Gloves on"');
    expect(lines[1]).toContain(`"'=cmd()"`);
    expect(lines[2]).toContain('"no"');
  });

  it('calls the API with the session token and maps errors', async () => {
    const real = await vi.importActual<typeof import('./safetyApi')>('./safetyApi');
    sessionStorage.removeItem('crm_access_token');
    await expect(real.safetyApi('/checklists')).rejects.toMatchObject({ status: 401 });
    sessionStorage.setItem('crm_access_token', 'tok');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] });
    expect(await real.safetyApi('/checklists')).toEqual([]);
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({ error: 'Manager required' }) });
    await expect(real.safetyApi('/checklists', {})).rejects.toMatchObject({ status: 403, message: 'Manager required' });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ detail: 'Bad' }) });
    await expect(real.safetyApi('/x', {})).rejects.toMatchObject({ message: 'Bad' });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => null });
    await expect(real.safetyApi('/x')).rejects.toMatchObject({ message: 'Safety request failed.' });
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => { throw new Error('x'); } });
    await expect(real.safetyApi('/x')).rejects.toMatchObject({ status: 0 });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(real.safetyApi('/x')).rejects.toMatchObject({ status: 0 });
    vi.unstubAllGlobals();
    sessionStorage.removeItem('crm_access_token');
  });
});
