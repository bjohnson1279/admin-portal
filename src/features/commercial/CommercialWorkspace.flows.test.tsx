import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CommercialWorkspace from './CommercialWorkspace';
import { commercialApi, CommercialError } from './commercialApi';

const auth = vi.hoisted(() => ({ token: 'test-token' }));
vi.mock('./commercialApi', () => ({
  commercialApi: vi.fn(),
  commercialToken: () => auth.token,
  CommercialError: class extends Error { constructor(public status: number, message: string) { super(message); } },
}));
const api = vi.mocked(commercialApi);

const account = { id: 'account-1', code: 'ACME', name: 'Acme Stores', state: 'active', version: 1, owner_id: 'owner-9', owner_name: null, active_site_count: 1, ownership_review_count: 0, contact_review_count: 0 };
const other = { ...account, id: 'account-2', code: 'BETA', name: 'Beta Foods', owner_name: 'Owner Two' };
const site = { id: 'site-1', code: 'NORTH', name: 'North branch', state: 'active', version: 2, property_id: 'property-1', customer_id: 'customer-1', customer_name: 'Local customer', property_address: 'North address', timezone: 'America/Denver', ownership_valid: true, dependencies: { active_jobs: 1, open_callbacks: 0 } };
const contact = { id: 'contact-1', site_id: null, name: 'Casey', responsibility: 'billing', email: 'casey@example.test', phone: null, is_primary: true, state: 'active', version: 3, source_email_id: null, source_phone_id: null };
let state: { account: typeof account; sites: typeof site[]; contacts: typeof contact[]; events: { id: string; action: string; reason: string; created_at: string }[]; more: boolean };

beforeEach(() => {
  auth.token = 'test-token';
  state = { account, sites: [site], contacts: [contact], events: [{ id: 'e1', action: 'site_linked', reason: 'Initial', created_at: '2026-12-01' }], more: true };
  api.mockReset();
  api.mockImplementation(async (path: string, body?: unknown) => {
    if (path === '/settings') return (body ? {} : { enabled: true, role: 'MANAGER' }) as never;
    if (path.startsWith('/?')) return { items: [state.account, other], has_more: state.more } as never;
    if (path === '/account-1') return state.account as never;
    if (path.startsWith('/account-1/sites?')) return { items: state.sites, has_more: state.more } as never;
    if (path.startsWith('/account-1/contacts?')) return { items: state.contacts, has_more: state.more } as never;
    if (path.startsWith('/account-1/events?')) return { items: state.events, has_more: state.more } as never;
    if (path.startsWith('/options?kind=owners')) return { items: [{ id: 'owner-1', name: 'Morgan Manager' }], has_more: false } as never;
    if (path.startsWith('/options?kind=contacts')) return { items: [{ id: 'email-1', kind: 'email', value: 'site@example.test' }, { id: 'phone-1', kind: 'phone', value: '+18015550100' }], has_more: false } as never;
    if (path.startsWith('/options')) return { items: [{ property_id: 'property-2', customer_id: 'customer-2', customer_name: 'South customer', address: 'South address', dependencies: { active_jobs: 2 } }], has_more: true } as never;
    if (path === '/account-1/billing-statement') return { account_id: 'account-1', account_code: 'ACME', account_name: 'Acme Stores', invoice_count: 3, total_invoiced: '300.00', total_paid: 200, total_outstanding: 100, sites: [{ site_id: 'site-1', site_code: 'NORTH', site_name: 'North branch', property_id: 'property-1', invoice_count: 3, total_invoiced: 300, total_paid: 200, total_outstanding: 100 }] } as never;
    if (path.endsWith('/transfer')) return { target_site_id: 'site-9', target_account_id: 'account-2' } as never;
    return state.account as never;
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = (path: string, body: object) => waitFor(() => expect(api).toHaveBeenCalledWith(path, expect.objectContaining(body)));
async function openAccount() {
  render(<CommercialWorkspace />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Acme Stores' }));
  await screen.findByRole('button', { name: /North branch/ });
  change('Action reason', 'Directory upkeep');
}

describe('commercial workspace manager flows', () => {
  it('lists accounts with filters, paging and an unknown owner', async () => {
    render(<CommercialWorkspace />);
    expect(await screen.findByText('Owner needs review')).toBeTruthy();
    change('Search accounts', 'acme');
    change('Account state', 'archived');
    fireEvent.click(await screen.findByText('Next accounts'));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringMatching(/q=acme&state=archived&offset=25/)));
    fireEvent.click(await screen.findByText('Previous accounts'));
    fireEvent.click(screen.getByText('Refresh'));
    fireEvent.click(screen.getByText('Disable directory'));
    await sent('/settings', { enabled: false });
  });

  it('edits account settings with a chosen owner and reopens an archived account', async () => {
    await openAccount();
    expect(screen.getByRole('option', { name: 'Current owner needs review' })).toBeTruthy();
    change('Find staff owner', 'mor');
    await screen.findByRole('option', { name: 'Morgan Manager' });
    change('Staff owner', 'owner-1');
    change('Organization name', 'Acme Retail');
    fireEvent.click(screen.getByText('Save account'));
    await sent('/account-1', { version: 1, name: 'Acme Retail', owner_id: 'owner-1', reason: 'Directory upkeep' });
  });

  it('reopens an archived account', async () => {
    state.account = { ...account, state: 'archived' };
    await openAccount();
    expect(screen.queryByText('Link another site')).toBeNull();
    fireEvent.click(await screen.findByText('Reopen account'));
    await sent('/account-1/reopen', { acknowledge_dependencies: false });
  });

  it('links a new site from a property search and pages properties', async () => {
    await openAccount();
    fireEvent.click(screen.getByText('Link another site'));
    change('Find eligible property', 'south');
    await screen.findByRole('option', { name: /South customer/ });
    change('Existing property', 'property-2');
    expect(screen.getByText('Existing dependencies: active jobs: 2')).toBeTruthy();
    fireEvent.click(screen.getByText('Next properties'));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining('offset=25')));
    fireEvent.click(await screen.findByText('Previous properties'));
    change('Existing property', 'property-2');
    change('Permanent site code', 'SOUTH');
    change('Site name', 'South branch');
    change('Site timezone', 'America/Denver');
    fireEvent.click(screen.getByText('Link site'));
    await sent('/account-1/sites', { property_id: 'property-2', code: 'SOUTH', name: 'South branch', timezone: 'America/Denver' });
    expect(await screen.findByText(/Directory change recorded/)).toBeTruthy();
  });

  it('edits, archives and transfers an existing site', async () => {
    await openAccount();
    expect(screen.getByText('Dependencies: active jobs: 1, open callbacks: 0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /North branch/ }));
    change('Site timezone', 'America/Boise');
    fireEvent.click(screen.getByText('Save site'));
    await sent('/account-1/sites/site-1', { version: 2, name: 'North branch', timezone: 'America/Boise' });

    fireEvent.click(await screen.findByRole('button', { name: /North branch/ }));
    change('Action reason', 'Store closed');
    fireEvent.click(screen.getByLabelText(/I reviewed dependencies/));
    fireEvent.click(screen.getByText('Archive site membership'));
    await sent('/account-1/sites/site-1/archive', { acknowledge_dependencies: true });

    fireEvent.click(await screen.findByRole('button', { name: /North branch/ }));
    change('Target commercial account', 'account-2');
    fireEvent.click(screen.getByText('Transfer site'));
    expect(await screen.findByText('Transferred site to account account-2 (new site site-9).')).toBeTruthy();
  });

  it('reopens an archived site and pages sites and history', async () => {
    state.sites = [{ ...site, state: 'archived' }];
    await openAccount();
    expect(screen.getByText(/site linked · Initial|site linked/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /North branch/ }));
    change('Action reason', 'Store reopened');
    fireEvent.click(screen.getByText('Reopen site membership'));
    await sent('/account-1/sites/site-1/reopen', { acknowledge_dependencies: false });
    fireEvent.click(await screen.findByText('Next sites'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/account-1/sites?offset=25'));
    fireEvent.click(await screen.findByText('Previous sites'));
    fireEvent.click(await screen.findByText('Next history'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/account-1/events?offset=25'));
    fireEvent.click(await screen.findByText('Previous history'));
  });

  it('creates a site-scoped contact from linked customer sources', async () => {
    await openAccount();
    change('Contact scope', 'site-1');
    await screen.findByRole('option', { name: 'site@example.test' });
    change('Contact name', 'Robin');
    change('Contact responsibility', 'on_site');
    change('Link customer email', 'email-1');
    change('Link customer phone', 'phone-1');
    expect((screen.getByLabelText('Contact email') as HTMLInputElement).value).toBe('site@example.test');
    fireEvent.click(screen.getByLabelText(/Primary for this responsibility/));
    fireEvent.click(screen.getByText('Create scoped contact'));
    await sent('/account-1/contacts', { site_id: 'site-1', name: 'Robin', responsibility: 'on_site', source_email_id: 'email-1', source_phone_id: 'phone-1', is_primary: true });
  });

  it('edits and archives account contacts and pages the contact list', async () => {
    await openAccount();
    expect(screen.getByText(/Casey � Billing inquiries � casey@example.test � Primary � active/)).toBeTruthy();
    fireEvent.click(screen.getByText('Edit Casey'));
    change('Contact phone', '+18015550111');
    fireEvent.click(screen.getByText('Save scoped contact'));
    await sent('/account-1/contacts/contact-1', { version: 3, phone: '+18015550111' });
    change('Action reason', 'Left company');
    fireEvent.click(await screen.findByText('Archive Casey'));
    await sent('/account-1/contacts/contact-1/archive', { version: 3 });
    fireEvent.click(await screen.findByText('Next contacts'));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringMatching(/contacts\?offset=25/)));
    fireEvent.click(await screen.findByText('Previous contacts'));
    fireEvent.click(screen.getByLabelText(/Show contacts needing source review/));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining('review=true')));
    fireEvent.click(screen.getByText('New scoped contact'));
  });

  it('loads the consolidated billing statement', async () => {
    await openAccount();
    fireEvent.click(screen.getByText('Load consolidated billing statement'));
    expect(await screen.findByText(/Invoices: 3 · Invoiced: 300.00 · Paid: 200 · Outstanding: 100/)).toBeTruthy();
  });

  it('reports detail load failures and summary failures', async () => {
    await openAccount();
    const original = api.getMockImplementation()!;
    api.mockImplementation(async (p, b) => { if (p.endsWith('/summary') || p.endsWith('/billing-statement')) throw new CommercialError(500, 'Summary unavailable'); return original(p, b); });
    fireEvent.click(screen.getByText('Load consolidated summary'));
    expect(await screen.findByText('Summary unavailable')).toBeTruthy();
    fireEvent.click(screen.getByText('Load consolidated billing statement'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/account-1/billing-statement'));
  });

  it('drops a rejected write and lets the user discard an interrupted one', async () => {
    await openAccount();
    const original = api.getMockImplementation()!;
    api.mockImplementation(async (p, b) => { if (b && p === '/account-1') throw new CommercialError(409, 'Version conflict'); return original(p, b); });
    fireEvent.click(screen.getByText('Save account'));
    expect(await screen.findByText('Version conflict')).toBeTruthy();
    expect(screen.queryByText('Retry saved directory request')).toBeNull();

    api.mockImplementation(async (p, b) => { if (b && p === '/account-1') throw new CommercialError(0, 'Connection interrupted'); return original(p, b); });
    fireEvent.click(screen.getByText('Save account'));
    expect(await screen.findByText('Connection interrupted')).toBeTruthy();
    fireEvent.click(screen.getByText('Discard pending retry and reload directory'));
    await waitFor(() => expect(screen.queryByText('Retry saved directory request')).toBeNull());
  });

  it('clears the directory when the signed-in session changes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<CommercialWorkspace />);
    await screen.findByRole('button', { name: 'Review Acme Stores' });
    auth.token = 'other-token';
    await vi.advanceTimersByTimeAsync(1100);
    expect(await screen.findByText('Your session changed. Reload the commercial directory.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Review Acme Stores' })).toBeNull();
  });
});
