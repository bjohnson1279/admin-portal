import { useEffect, useState } from 'react';
import { playbookApi, playbookToken, PlaybookError } from './playbookApi';
import type { PlaybookRun } from './playbookApi';

interface Options {
  properties: { id: string; address: string; customer_name: string }[];
  templates: { id: string; template_key: string; title: string; version: number }[];
  jobs: { id: string; property_id: string; scheduled_start?: string }[];
}

export default function PlaybookWorkspace({ mode, jobId }: { mode: 'staff' | 'technician'; jobId?: string }) {
  const [token] = useState(playbookToken());
  const [enabled, setEnabled] = useState(false);
  const [role, setRole] = useState('');
  const [items, setItems] = useState<PlaybookRun[]>([]);
  const [selected, setSelected] = useState<PlaybookRun>();
  const [options, setOptions] = useState<Options>({ properties: [], templates: [], jobs: [] });
  const [propertyId, setPropertyId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [completionGate, setCompletionGate] = useState<{ ready: boolean; blocking_reasons?: string[] }>();
  const [accessInstructions, setAccessInstructions] = useState('');
  const [knownHazards, setKnownHazards] = useState('');
  const [petsNotes, setPetsNotes] = useState('');
  const [pestConcerns, setPestConcerns] = useState('');
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [exceptions, setExceptions] = useState<Record<string, string>>({});
  const [observations, setObservations] = useState('');
  const [followUp, setFollowUp] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [promoteToBrief, setPromoteToBrief] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  function fail(e: unknown) {
    setNotice(e instanceof Error ? e.message : 'Playbook request failed');
    if (e instanceof PlaybookError && [401, 403, 404].includes(e.status)) {
      setSelected(undefined);
      setItems([]);
    }
  }

  async function load(active: () => boolean = () => true) {
    const settings = await playbookApi<{ enabled: boolean; role: string }>('/settings');
    if (!active()) return;
    setEnabled(settings.enabled);
    setRole(settings.role);
    if (!settings.enabled) {
      setItems([]);
      return;
    }
    const q = new URLSearchParams();
    if (jobId) q.set('job_id', jobId);
    if (propertyId) q.set('property_id', propertyId);
    const list = await playbookApi<{ items: PlaybookRun[] }>('/?' + q);
    if (!active()) return;
    setItems(list.items);
    if (mode === 'staff') {
      const opt = await playbookApi<Options>('/options');
      if (active()) setOptions(opt);
    }
  }

  useEffect(() => {
    let active = true;
    setBusy(true);
    load(() => active)
      .catch(e => {
        if (active) fail(e);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [token, propertyId, jobId]);

  function choose(run: PlaybookRun) {
    setSelected(run);
    setResponses(run.responses || {});
    setExceptions(run.exceptions || {});
    setObservations(run.observations || '');
    setFollowUp(Boolean(run.follow_up_flagged));
    setReviewNotes(run.review_notes || '');
  }

  async function act(path: string, body: Record<string, unknown>) {
    setBusy(true);
    setNotice('');
    try {
      const updated = await playbookApi<PlaybookRun>(path, body);
      choose(updated);
      setNotice('Saved and confirmed by the server.');
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Property service playbooks" className="space-y-4">
      <h2 className="text-xl font-semibold">Property service playbooks</h2>
      <p role="status" aria-live="polite">
        {busy ? 'Working…' : notice}
      </p>
      {!token && <p>Sign in through your organization to view property playbooks.</p>}
      {token && !enabled && !busy && (
        <div>
          <p>Property service playbooks are not enabled for your organization.</p>
          {['MANAGER', 'SUPER_ADMIN'].includes(role) && (
            <button
              onClick={async () => {
                setBusy(true);
                try {
                  await playbookApi('/settings', { enabled: true });
                  await load();
                } catch (e) {
                  fail(e);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Enable playbooks
            </button>
          )}
        </div>
      )}
      {enabled && (
        <>
          {mode === 'staff' && (
            <fieldset disabled={busy} className="border rounded p-4 space-y-3">
              <legend>Property service brief</legend>
              <label>
                Property{' '}
                <select value={propertyId} onChange={e => setPropertyId(e.target.value)}>
                  <option value="">All properties</option>
                  {options.properties.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.customer_name} — {p.address}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Access instructions{' '}
                <textarea value={accessInstructions} onChange={e => setAccessInstructions(e.target.value)} />
              </label>
              <label>
                Known hazards <input value={knownHazards} onChange={e => setKnownHazards(e.target.value)} />
              </label>
              <label>
                Pets notes <input value={petsNotes} onChange={e => setPetsNotes(e.target.value)} />
              </label>
              <label>
                Pest concerns <input value={pestConcerns} onChange={e => setPestConcerns(e.target.value)} />
              </label>
              <button
                disabled={!propertyId || !accessInstructions.trim()}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await playbookApi('/briefs', {
                      property_id: propertyId,
                      access_instructions: accessInstructions,
                      known_hazards: knownHazards,
                      pets_notes: petsNotes,
                      pest_concerns: pestConcerns,
                    });
                    setNotice('Property brief saved.');
                    await load();
                  } catch (e) {
                    fail(e);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save property brief
              </button>
              <div className="pt-2 border-t space-y-2">
                <label>
                  Checklist template{' '}
                  <select value={templateId} onChange={e => setTemplateId(e.target.value)}>
                    <option value="">Select template</option>
                    {options.templates.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.title} (v{t.version})
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <button
                    disabled={!propertyId || !templateId}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await playbookApi('/assignments', { property_id: propertyId, checklist_version_id: templateId });
                        setNotice('Template assigned to property.');
                        await load();
                      } catch (e) {
                        fail(e);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Assign template
                  </button>
                  <button
                    disabled={!templateId}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await playbookApi('/templates/retire', { checklist_version_id: templateId });
                        setTemplateId('');
                        setNotice('Template retired.');
                        await load();
                      } catch (e) {
                        fail(e);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Retire template
                  </button>
                </div>
              </div>
            </fieldset>
          )}

          {items.length === 0 ? (
            <p>No active playbook runs match this view.</p>
          ) : (
            <ul>
              {items.map(r => (
                <li key={r.id}>
                  <button disabled={busy} onClick={() => choose(r)}>
                    {r.property_address || r.property_id} — {r.checklist_title || 'Checklist'} · {r.state}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected && (
            <article className="border rounded p-4 space-y-3">
              <h3 className="font-semibold">
                {selected.property_address || selected.property_id} · {selected.state}
              </h3>
              <div>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const check = await playbookApi<{ ready: boolean; blocking_reasons?: string[] }>(
                        '/completion-check?job_id=' + encodeURIComponent(selected.job_id)
                      );
                      setCompletionGate(check);
                    } catch (e) {
                      fail(e);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Check completion gate
                </button>
                {completionGate && (
                  <p role="note">
                    Completion gate: {completionGate.ready ? 'Ready for job completion' : 'Blocked'}
                    {completionGate.blocking_reasons?.length ? ` (${completionGate.blocking_reasons.join(', ')})` : ''}
                  </p>
                )}
              </div>
              <p>Access: {selected.brief_snapshot.access_instructions}</p>
              {selected.brief_snapshot.known_hazards && <p>Hazards: {selected.brief_snapshot.known_hazards}</p>}
              {selected.brief_snapshot.pets_notes && <p>Pets: {selected.brief_snapshot.pets_notes}</p>}

              {selected.state === 'pending_ack' && (
                <button
                  disabled={busy}
                  onClick={() => act('/' + selected.id + '/acknowledge', { id: selected.id, version: selected.version })}
                >
                  Acknowledge property brief
                </button>
              )}

              {selected.state === 'in_progress' && (
                <fieldset disabled={busy} className="space-y-2">
                  <legend>Visit checklist</legend>
                  {selected.checklist_snapshot.map(task => (
                    <div key={task.id}>
                      <label>
                        {task.label} {task.required ? '(Required)' : '(Optional)'}{' '}
                        <input
                          aria-label={`Response for ${task.label}`}
                          value={responses[task.id] || ''}
                          onChange={e => setResponses({ ...responses, [task.id]: e.target.value })}
                        />
                      </label>
                      <label>
                        Exception for {task.label}{' '}
                        <input
                          aria-label={`Exception for ${task.label}`}
                          value={exceptions[task.id] || ''}
                          onChange={e => setExceptions({ ...exceptions, [task.id]: e.target.value })}
                        />
                      </label>
                    </div>
                  ))}
                  <label>
                    Visit observations{' '}
                    <textarea value={observations} onChange={e => setObservations(e.target.value)} />
                  </label>
                  <label>
                    <input type="checkbox" checked={followUp} onChange={e => setFollowUp(e.target.checked)} /> Flag for
                    office follow-up
                  </label>
                  <button
                    onClick={() =>
                      act('/' + selected.id + '/submit', {
                        id: selected.id,
                        version: selected.version,
                        responses,
                        exceptions,
                        observations,
                        follow_up_flagged: followUp,
                      })
                    }
                  >
                    Submit checklist
                  </button>
                </fieldset>
              )}

              {mode === 'staff' && selected.state === 'submitted' && (
                <fieldset disabled={busy} className="space-y-2">
                  <legend>Office review</legend>
                  <label>
                    Review notes <textarea value={reviewNotes} onChange={e => setReviewNotes(e.target.value)} />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={promoteToBrief}
                      onChange={e => setPromoteToBrief(e.target.checked)}
                    />{' '}
                    Promote observation into standing property brief
                  </label>
                  <button
                    disabled={!reviewNotes.trim()}
                    onClick={() =>
                      act('/' + selected.id + '/review', {
                        id: selected.id,
                        version: selected.version,
                        review_notes: reviewNotes,
                        promote_to_brief: promoteToBrief,
                      })
                    }
                  >
                    Complete review
                  </button>
                </fieldset>
              )}
            </article>
          )}
        </>
      )}
    </section>
  );
}
