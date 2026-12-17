import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogWorkspace from './CatalogWorkspace';
import { catalogApi, CatalogError } from './catalogApi';

const auth = vi.hoisted(() => ({ token: 'test-token' as string | null }));
vi.mock('./catalogApi', () => ({
  catalogApi: vi.fn(),
  catalogToken: () => auth.token,
  CatalogError: class extends Error { constructor(public status: number, message: string) { super(message); } },
}));
const api = vi.mocked(catalogApi);

const data = { trade_name: 'Test product', manufacturer: 'Maker', category: 'pesticide', jurisdiction: 'UT', identifier_status: 'known', identifier_type: 'EPA', identifier_value: '123-4', identifier_reason: '', label_required: true, sds_required: true, document_exception: '', inventory_item_id: null };
const docs = [
  { id: 'doc-1', name: 'Label', document_type: 'label', source_kind: 'manufacturer', source_authority: 'Maker', source_url: 'https://example.com/label', source_date: '2026-01-01', retrieved_at: '2026-02-01', sha256: 'abc' },
  { id: 'doc-2', name: 'SDS', document_type: 'sds', source_kind: 'regulator', source_authority: 'EPA', retrieved_at: '2026-02-01', sha256: 'def' },
];
const version = (revision: number, status: string, extra = {}) => ({ revision, status, version: revision + 1, data, documents: [] as typeof docs, ...extra });
const makeProduct = (...versions: ReturnType<typeof version>[]) => ({ id: 'product-1', code: 'TEST', versions, events: [{ id: 'e1', action: 'created', reason: 'New', created_at: '2026-01-01' }] });
let product = makeProduct(version(1, 'draft'));
let settings = { enabled: true, role: 'MANAGER' };
let more = false;

beforeEach(() => {
  auth.token = 'test-token';
  product = makeProduct(version(1, 'draft'));
  settings = { enabled: true, role: 'MANAGER' };
  more = false;
  api.mockReset();
  api.mockImplementation(async (path: string, body?: unknown) => {
    if (path === '/settings') return (body ? { enabled: true } : settings) as never;
    if (path === '/options') return [{ id: 'inv-1', name: 'Bait', sku: 'B-1' }] as never;
    if (path.startsWith('/?')) return { items: [product], has_more: more } as never;
    if (path === '/service-reports' && body) return { id: 'report-1', job_id: 'job-1', status: 'draft', chemical_applications: [{}], unverified_warnings: [] } as never;
    if (path.startsWith('/service-reports?') || path === '/service-reports') return { reports: [{ id: 'report-2', job_id: 'job-2', status: 'published', chemical_applications: [], unverified_warnings: [{}] }] } as never;
    if (path === '/service-reports/report-1/publish') return { id: 'report-1', job_id: 'job-1', status: 'published', chemical_applications: [{}], unverified_warnings: [] } as never;
    if (path.includes('/documents/doc-1')) return { data: 'JVBERg==', name: 'Label/v1' } as never;
    if (path.includes('/documents/doc-2')) return { data: null, name: 'SDS' } as never;
    return product as never;
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openProduct = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /TEST — Test product/ }));
  await screen.findByRole('heading', { name: 'TEST' });
  await waitFor(() => expect(screen.queryByText('Working…')).toBeNull());
};
const sent = (path: string, body: object) => waitFor(() => expect(api).toHaveBeenCalledWith(path, expect.objectContaining(body)));

describe('catalog workspace', () => {
  it('asks for sign-in without a session', async () => {
    auth.token = null;
    api.mockRejectedValue(new CatalogError(401, 'Sign in through your organization to view product references.'));
    render(<CatalogWorkspace mode="staff" />);
    expect(await screen.findByText('Sign in through your organization to view product references.', { selector: 'p:not([role])' })).toBeTruthy();
  });

  it('lets a manager enable a disabled catalog', async () => {
    settings = { enabled: false, role: 'MANAGER' };
    render(<CatalogWorkspace mode="staff" />);
    fireEvent.click(await screen.findByText('Enable product catalog'));
    await sent('/settings', { enabled: true });
  });

  it('edits and submits a draft with source evidence', async () => {
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    change('Category', 'non_pesticide');
    change('Identifier status', 'not_applicable');
    change('Identifier explanation', 'Not registered');
    fireEvent.click(screen.getByLabelText('SDS evidence required'));
    change('Not-applicable document explanation', 'No SDS issued');
    change('Inventory reference (optional)', 'inv-1');
    expect(screen.getByText(/Save changed product details/)).toBeTruthy();
    change('Action reason', 'Correct details');
    fireEvent.click(screen.getByText('Save draft'));
    await sent('/product-1/save', { reason: 'Correct details', data: expect.objectContaining({ category: 'non_pesticide', sds_required: false, inventory_item_id: 'inv-1' }) });
    expect(await screen.findByText('Saved and confirmed by the server.')).toBeTruthy();

    change('Action reason', 'Add label');
    change('Document type', 'label');
    change('Document name', 'Label');
    change('Source kind', 'regulator');
    change('Source authority', 'EPA');
    change('HTTPS source URL (optional with PDF)', 'https://example.com/label');
    change('Unknown document date reason', 'Undated label');
    fireEvent.click(screen.getByText('Add document'));
    await sent('/product-1/document', { name: 'Label', source_kind: 'regulator', source_url: 'https://example.com/label', source_date: null, unknown_date_reason: 'Undated label' });

    change('Action reason', 'Ready');
    fireEvent.click(screen.getByText('Submit source review'));
    await sent('/product-1/submit', { reason: 'Ready', revision: 1 });
  });

  it('validates and uploads a PDF copy', async () => {
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    change('Action reason', 'Attach PDF');
    change('Document name', 'Label');
    change('Source authority', 'Maker');
    change('Document date (if known)', '2026-01-01');
    const input = screen.getByLabelText('PDF copy (optional with source URL)');
    fireEvent.change(input, { target: { files: [new File(['x'], 'label.txt', { type: 'text/plain' })] } });
    fireEvent.click(screen.getByText('Add document'));
    expect(await screen.findByText('Choose a PDF up to 2 MB.')).toBeTruthy();
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'label.pdf', { type: 'application/pdf' })] } });
    fireEvent.click(screen.getByText('Add document'));
    await sent('/product-1/document', { source_date: '2026-01-01', source_url: null, data: expect.any(String) });
  });

  it('downloads stored evidence, explains reference-only evidence, and removes documents', async () => {
    product = makeProduct(version(1, 'draft', { documents: docs }));
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:pdf'), revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    expect(screen.getByText('Open source reference')).toBeTruthy();
    expect(screen.getByText(/Document date unknown/)).toBeTruthy();
    fireEvent.click(screen.getByText('Download Label'));
    await waitFor(() => expect(click).toHaveBeenCalled());
    fireEvent.click(await screen.findByText('Download SDS'));
    expect(await screen.findByText('This evidence is a source reference. Use its source link.')).toBeTruthy();
    change('Action reason', 'Outdated');
    fireEvent.click(screen.getByText('Remove SDS'));
    await sent('/product-1/remove_document', { document_id: 'doc-2', reason: 'Outdated' });
  });

  it('rejects a review, withdraws an active version and creates a successor', async () => {
    product = makeProduct(version(1, 'active', { verified_at: '2026-03-01', review_due_at: '2027-03-01' }), version(2, 'in_review'));
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    change('Action reason', 'Wrong label');
    fireEvent.click(screen.getByText('Reject source review'));
    await sent('/product-1/reject', { revision: 2, reason: 'Wrong label' });

    await openProduct();
    change('Product version', '1');
    expect(screen.getByText(/reviewed .* review due/)).toBeTruthy();
    change('Action reason', 'Recalled');
    fireEvent.click(screen.getByText('Withdraw active version'));
    await sent('/product-1/withdraw', { revision: 1 });

    await openProduct();
    change('Product version', '1');
    change('Action reason', 'New label');
    fireEvent.click(screen.getByText('Create successor draft'));
    await sent('/product-1/next_version', { revision: 1 });
    expect(screen.getByText(/created · New/)).toBeTruthy();
  });

  it('starts a new draft from an open product and refreshes the open product', async () => {
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    fireEvent.click(screen.getByText('Refresh'));
    await waitFor(() => expect(api.mock.calls.filter(([p]) => p === '/product-1').length).toBe(2));
    fireEvent.click(await screen.findByText('New product draft'));
    expect(screen.getByLabelText('Permanent product code')).toBeTruthy();
  });

  it('pages and filters the product list', async () => {
    more = true;
    render(<CatalogWorkspace mode="staff" />);
    await screen.findByRole('button', { name: /TEST — Test product/ });
    fireEvent.click(screen.getByText('Next'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/?offset=25'));
    fireEvent.click(await screen.findByText('Previous'));
    await waitFor(() => expect(screen.getByText('Previous').hasAttribute('disabled')).toBe(true));
    change('Version status', 'active');
    await waitFor(() => expect(api).toHaveBeenCalledWith('/?offset=0&status=active'));
  });

  it('generates, loads and publishes verified service reports', async () => {
    render(<CatalogWorkspace mode="staff" />);
    await screen.findByRole('button', { name: /TEST — Test product/ });
    change('Job ID for service report', 'job-1');
    fireEvent.click(screen.getByText('Generate service report'));
    expect(await screen.findByText('Generated service report report-1 (draft).')).toBeTruthy();
    fireEvent.click(screen.getByText('Publish report'));
    expect(await screen.findByText('Published service report report-1.')).toBeTruthy();
    fireEvent.click(screen.getByText('Load service reports'));
    expect(await screen.findByText(/Report report-2 · Job job-2 · Status: published · 0 applications · 1 warnings/)).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/service-reports?job_id=job-1');
  });

  it('clears the view on authorization errors and reports other failures', async () => {
    render(<CatalogWorkspace mode="staff" />);
    await openProduct();
    api.mockRejectedValueOnce(new CatalogError(403, 'Not allowed'));
    change('Action reason', 'x');
    fireEvent.click(screen.getByText('Save draft'));
    expect(await screen.findByText('Not allowed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /TEST — Test product/ })).toBeNull();
    api.mockRejectedValueOnce('boom');
    fireEvent.click(screen.getByText('Load compliance summary'));
    expect(await screen.findByText('Catalog request failed')).toBeTruthy();
  });

  it('shows the technician empty state for an assigned job', async () => {
    settings = { enabled: true, role: 'TECHNICIAN' };
    api.mockImplementation(async (path: string) => (path === '/settings' ? settings : { items: [], has_more: false }) as never);
    render(<CatalogWorkspace mode="technician" jobId="job-1" />);
    expect(await screen.findByText(/No active, review-current product references/)).toBeTruthy();
    expect(api).not.toHaveBeenCalledWith('/options');
  });
});
