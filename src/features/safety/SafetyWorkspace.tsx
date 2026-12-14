import { useEffect, useState } from 'react';
import { itemKey, logsToCsv, safetyApi, safetyToken } from './safetyApi';
import type { SafetyChecklist, SafetyItem, SafetyLog, SafetySummary } from './safetyApi';
import { catalogApi } from '../catalog/catalogApi';
import type { CatalogProduct } from '../catalog/catalogApi';

type Draft = {
  id?: string;
  version?: number;
  name: string;
  regulation: string;
  description: string;
  scope: SafetyChecklist['scope'];
  catalog_product_id: string;
  requires_ppe_photo: boolean;
  active: boolean;
  items: SafetyItem[];
};

const emptyDraft = (): Draft => ({
  name: '',
  regulation: '',
  description: '',
  scope: 'all',
  catalog_product_id: '',
  requires_ppe_photo: false,
  active: true,
  items: [{ key: '', label: '', required: true }],
});

// Starting points a manager can adopt and edit. Not legal advice; each company sets its own.
const TEMPLATES: Draft[] = [
  {
    ...emptyDraft(),
    name: 'General site safety',
    regulation: 'OSHA 29 CFR 1910.132',
    items: [
      { key: 'hazard_walk', label: 'Walked the work area and noted hazards', required: true },
      { key: 'people_pets_clear', label: 'Confirmed people and pets are clear of the treatment area', required: true },
      { key: 'ladder_check', label: 'Inspected ladder and tools before use', required: false },
    ],
  },
  {
    ...emptyDraft(),
    name: 'Pesticide application PPE',
    regulation: 'EPA label PPE / 40 CFR 170 (WPS)',
    scope: 'pesticide',
    requires_ppe_photo: true,
    items: [
      { key: 'label_read', label: 'Read the product label PPE and re-entry requirements', required: true },
      { key: 'gloves', label: 'Wearing chemical-resistant gloves', required: true },
      { key: 'eye_protection', label: 'Wearing protective eyewear', required: true },
      { key: 'long_sleeves', label: 'Wearing long sleeves, long pants, shoes and socks', required: true },
      { key: 'spill_kit', label: 'Spill kit and eyewash available in the vehicle', required: true },
      { key: 'wind_check', label: 'Checked wind and weather against label limits', required: true },
    ],
  },
];

const scopeLabel: Record<string, string> = {
  all: 'Every job',
  pesticide: 'Jobs using a pesticide',
  non_pesticide: 'Jobs using a non-pesticide product',
  product: 'Jobs using one product',
};

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export default function SafetyWorkspace() {
  const [token] = useState(safetyToken());
  const [checklists, setChecklists] = useState<SafetyChecklist[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [summary, setSummary] = useState<SafetySummary>();
  const [logs, setLogs] = useState<SafetyLog[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(isoDay(new Date()));
  const [draft, setDraft] = useState<Draft>();
  const [photo, setPhoto] = useState<SafetyLog>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const range = () => {
    const q = new URLSearchParams();
    if (from) q.set('from', new Date(from + 'T00:00:00').toISOString());
    if (to) q.set('to', new Date(to + 'T23:59:59.999').toISOString());
    return q;
  };

  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setNotice('');
    try {
      return await work();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Safety request failed');
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function loadReport() {
    const q = range();
    const [s, l] = await Promise.all([
      safetyApi<SafetySummary>('/summary?' + q),
      safetyApi<{ items: SafetyLog[]; has_more: boolean }>('/logs?' + new URLSearchParams({ ...Object.fromEntries(q), limit: '500' })),
    ]);
    setSummary(s);
    setLogs(l.items);
    setHasMore(l.has_more);
  }

  useEffect(() => {
    if (!token) return;
    run(async () => {
      setChecklists(await safetyApi<SafetyChecklist[]>('/checklists?include_inactive=true'));
      await loadReport();
    });
    // The catalog is optional: product-specific checklists need it, nothing else does.
    catalogApi<{ items: CatalogProduct[] }>('/?limit=50')
      .then(r => setProducts(r.items || []))
      .catch(() => setProducts([]));
  }, [token]);

  if (!token) return <p role="status">Sign in through your organization to manage safety checklists.</p>;

  function edit(c: SafetyChecklist) {
    setDraft({
      id: c.id,
      version: c.version,
      name: c.name,
      regulation: c.regulation || '',
      description: c.description || '',
      scope: c.scope,
      catalog_product_id: c.catalog_product_id || '',
      requires_ppe_photo: c.requires_ppe_photo,
      active: c.active,
      items: c.items.map(i => ({ ...i })),
    });
  }

  function setItem(index: number, patch: Partial<SafetyItem>) {
    setDraft(d => d && { ...d, items: d.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) });
  }

  async function save() {
    if (!draft) return;
    const items = draft.items.filter(i => i.label.trim());
    const taken = new Set(items.map(i => i.key).filter(Boolean));
    const body = {
      ...(draft.id ? { id: draft.id, version: draft.version } : {}),
      name: draft.name.trim(),
      regulation: draft.regulation.trim(),
      description: draft.description.trim(),
      scope: draft.scope,
      catalog_product_id: draft.scope === 'product' ? draft.catalog_product_id : undefined,
      requires_ppe_photo: draft.requires_ppe_photo,
      active: draft.active,
      items: items.map(i => {
        const key = i.key || itemKey(i.label, taken);
        taken.add(key);
        return { key, label: i.label.trim(), required: i.required };
      }),
    };
    const saved = await run(() => safetyApi<SafetyChecklist>(draft.id ? `/checklists/${draft.id}` : '/checklists', body));
    if (!saved) return;
    setChecklists(list => [saved, ...list.filter(c => c.id !== saved.id)].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)));
    setDraft(undefined);
    setNotice(`Saved "${saved.name}" (version ${saved.version}).`);
  }

  function exportCsv() {
    const blob = new Blob([logsToCsv(logs)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safety-logs-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const productName = (id?: string | null) => {
    const p = products.find(x => x.id === id);
    const v = p?.versions.find(x => x.status === 'active') || p?.versions[p.versions.length - 1];
    return p ? `${v?.data.trade_name || p.code} (${p.code})` : id || '';
  };

  return (
    <section aria-label="Safety compliance" className="space-y-6">
      <h2 className="text-xl font-semibold">Safety checklists & compliance</h2>
      <p className="text-sm text-gray-600">
        Technicians must submit the applicable checklists, and a PPE photo where required, before a job can be clocked in. With no active checklist, jobs are not gated.
      </p>
      {notice && <p role="status">{notice}</p>}

      <section aria-label="Compliance summary" className="border rounded p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <h3 className="font-semibold mr-auto">Compliance</h3>
          <label>From <input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
          <button disabled={busy} onClick={() => run(loadReport)}>Refresh</button>
          <button disabled={busy || logs.length === 0} onClick={exportCsv}>Export audit CSV</button>
        </div>
        {summary && (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div><dt>Compliance rate</dt><dd className="text-2xl font-bold">{summary.compliance_rate === null ? '—' : `${summary.compliance_rate}%`}</dd></div>
              <div><dt>Jobs started</dt><dd className="text-2xl font-bold">{summary.jobs_started}</dd></div>
              <div><dt>Started with safety log</dt><dd className="text-2xl font-bold">{summary.jobs_compliant}</dd></div>
              <div><dt>Safety logs</dt><dd className="text-2xl font-bold">{summary.logs_submitted}</dd></div>
              <div><dt>With PPE photo</dt><dd className="text-2xl font-bold">{summary.logs_with_ppe_photo}</dd></div>
            </dl>
            {!summary.required && <p role="alert">No active checklist: jobs can start without a safety log.</p>}
            {summary.by_technician.length > 0 && (
              <table aria-label="Compliance by technician" className="w-full text-sm">
                <thead><tr><th className="text-left">Technician</th><th>Jobs started</th><th>With safety log</th></tr></thead>
                <tbody>
                  {summary.by_technician.map(t => (
                    <tr key={t.technician_id || 'unassigned'}>
                      <td>{t.technician_email || 'Unassigned'}</td>
                      <td className="text-center">{t.jobs_started}</td>
                      <td className="text-center">{t.jobs_compliant}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {summary.noncompliant_jobs.length > 0 && (
              <details>
                <summary>{summary.noncompliant_jobs.length} job(s) started without a safety log</summary>
                <ul>{summary.noncompliant_jobs.map(j => <li key={j.job_id}>Job {j.job_id} · started {new Date(j.actual_arrival).toLocaleString()}</li>)}</ul>
              </details>
            )}
          </>
        )}
      </section>

      <section aria-label="Checklist templates" className="border rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold mr-auto">Checklist templates</h3>
          <button disabled={busy} onClick={() => setDraft(emptyDraft())}>New checklist</button>
          {TEMPLATES.map(t => (
            <button key={t.name} disabled={busy} onClick={() => setDraft({ ...t, items: t.items.map(i => ({ ...i })) })}>Start from: {t.name}</button>
          ))}
        </div>
        {checklists.length === 0 && <p>No checklists yet.</p>}
        <ul className="space-y-1">
          {checklists.map(c => (
            <li key={c.id}>
              <strong>{c.name}</strong> · {scopeLabel[c.scope]}{c.scope === 'product' ? `: ${productName(c.catalog_product_id)}` : ''} · {c.items.length} items
              {c.requires_ppe_photo ? ' · PPE photo' : ''} · v{c.version} · {c.active ? 'Active' : 'Inactive'}{' '}
              <button disabled={busy} onClick={() => edit(c)} aria-label={`Edit ${c.name}`}>Edit</button>
            </li>
          ))}
        </ul>

        {draft && (
          <fieldset disabled={busy} className="border rounded p-3 space-y-2">
            <legend>{draft.id ? `Edit checklist (v${draft.version})` : 'New checklist'}</legend>
            <label className="block">Name <input value={draft.name} maxLength={160} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="block">Regulation <input value={draft.regulation} maxLength={160} placeholder="e.g. OSHA 29 CFR 1910.132" onChange={e => setDraft({ ...draft, regulation: e.target.value })} /></label>
            <label className="block">Description <textarea value={draft.description} maxLength={2000} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
            <label className="block">
              Applies to{' '}
              <select value={draft.scope} onChange={e => setDraft({ ...draft, scope: e.target.value as Draft['scope'] })}>
                {Object.entries(scopeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {draft.scope === 'product' && (
              <label className="block">
                Catalog product{' '}
                <select value={draft.catalog_product_id} onChange={e => setDraft({ ...draft, catalog_product_id: e.target.value })}>
                  <option value="">Choose a product</option>
                  {products.map(p => <option key={p.id} value={p.id}>{productName(p.id)}</option>)}
                </select>
                {products.length === 0 && <span> Enable the product catalog to target one product.</span>}
              </label>
            )}
            <label className="block"><input type="checkbox" checked={draft.requires_ppe_photo} onChange={e => setDraft({ ...draft, requires_ppe_photo: e.target.checked })} /> Require a PPE photo</label>
            <label className="block"><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} /> Active</label>
            <ol className="list-decimal pl-6 space-y-1">
              {draft.items.map((item, i) => (
                <li key={i}>
                  <input aria-label={`Item ${i + 1}`} value={item.label} maxLength={300} onChange={e => setItem(i, { label: e.target.value })} />{' '}
                  <label><input type="checkbox" checked={item.required} onChange={e => setItem(i, { required: e.target.checked })} /> Required</label>{' '}
                  <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}>Remove</button>
                </li>
              ))}
            </ol>
            <button type="button" disabled={draft.items.length >= 40} onClick={() => setDraft({ ...draft, items: [...draft.items, { key: '', label: '', required: true }] })}>Add item</button>
            <div className="flex gap-2">
              <button type="button" onClick={save} disabled={!draft.name.trim() || !draft.items.some(i => i.label.trim()) || (draft.scope === 'product' && !draft.catalog_product_id)}>Save checklist</button>
              <button type="button" onClick={() => setDraft(undefined)}>Cancel</button>
            </div>
          </fieldset>
        )}
      </section>

      <section aria-label="Safety log audit trail" className="border rounded p-4 space-y-2">
        <h3 className="font-semibold">Audit trail</h3>
        {logs.length === 0 && <p>No safety logs in this range.</p>}
        {hasMore && <p>Showing the newest 500 logs. Narrow the date range to export the rest.</p>}
        {logs.length > 0 && (
          <table className="w-full text-sm">
            <thead><tr><th className="text-left">Submitted</th><th className="text-left">Job</th><th className="text-left">Technician</th><th className="text-left">Products</th><th className="text-left">Checklists</th><th>PPE photo</th></tr></thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td>{new Date(l.submitted_at).toLocaleString()}</td>
                  <td>{l.customer_name ? `${l.customer_name}, ${l.property_address}` : l.job_id}</td>
                  <td>{l.technician_email || l.submitted_by_email}</td>
                  <td>{l.products.map(p => p.code).join(', ') || 'None'}</td>
                  <td>{l.checklists.map(c => c.name).join(', ')}</td>
                  <td className="text-center">
                    {l.has_ppe_photo ? (
                      <button disabled={busy} onClick={async () => { const full = await run(() => safetyApi<SafetyLog>('/logs/' + l.id)); if (full) setPhoto(full); }}>View photo</button>
                    ) : 'No'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {photo?.ppe_photo_data_url && (
          <figure>
            <img src={photo.ppe_photo_data_url} alt={`PPE photo for job ${photo.job_id}`} style={{ maxWidth: 320 }} />
            <figcaption>
              {photo.technician_email || photo.submitted_by_email} · {new Date(photo.submitted_at).toLocaleString()}{' '}
              <button onClick={() => setPhoto(undefined)}>Close</button>
            </figcaption>
          </figure>
        )}
      </section>
    </section>
  );
}
