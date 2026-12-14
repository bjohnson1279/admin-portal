import { apiFetch } from '../../auth/apiClient';

// Feature #27: OSHA/EPA safety checklists. Rules live on the server (safety_api).
export interface SafetyItem {
  key: string;
  label: string;
  required: boolean;
}

export interface SafetyChecklist {
  id: string;
  name: string;
  description?: string | null;
  regulation?: string | null;
  scope: 'all' | 'pesticide' | 'non_pesticide' | 'product';
  catalog_product_id?: string | null;
  items: SafetyItem[];
  requires_ppe_photo: boolean;
  active: boolean;
  version: number;
  updated_at?: string;
}

export interface SafetyLog {
  id: string;
  job_id: string;
  technician_id?: string | null;
  technician_email?: string | null;
  submitted_by: string;
  submitted_by_email?: string | null;
  customer_name?: string | null;
  property_address?: string | null;
  products: { id: string; code: string; trade_name: string; category: string; identifier_value?: string | null }[];
  checklists: { id: string; name: string; version: number; regulation?: string | null; items: SafetyItem[] }[];
  responses: Record<string, Record<string, boolean>>;
  has_ppe_photo: boolean;
  ppe_photo_data_url?: string;
  notes?: string | null;
  submitted_at: string;
}

export interface SafetySummary {
  from: string;
  to: string;
  required: boolean;
  active_checklists: number;
  jobs_started: number;
  jobs_compliant: number;
  compliance_rate: number | null;
  logs_submitted: number;
  logs_with_ppe_photo: number;
  by_technician: { technician_id: string | null; technician_email: string | null; jobs_started: number; jobs_compliant: number }[];
  by_checklist: { checklist_id: string; name: string; logs: number }[];
  noncompliant_jobs: { job_id: string; technician_id: string | null; actual_arrival: string }[];
}

export const safetyToken = () => sessionStorage.getItem('crm_access_token');
export class SafetyError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const base = ((import.meta as unknown as { env: Record<string, string> }).env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '') + '/safety';

export async function safetyApi<T>(path: string, body?: unknown): Promise<T> {
  const token = safetyToken();
  if (!token) throw new SafetyError(401, 'Sign in through your organization to manage safety checklists.');
  let response: Response;
  try {
    response = await apiFetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new SafetyError(0, 'Connection interrupted. Your change is not confirmed; retry when connected.');
  }
  let value: any;
  try {
    value = await response.json();
  } catch {
    throw new SafetyError(0, 'Response could not be confirmed. Retry the same action.');
  }
  if (!response.ok) throw new SafetyError(response.status, value?.error || value?.detail || 'Safety request failed.');
  return value as T;
}

/** A stable item key from its label: "Gloves on!" -> "gloves_on". */
export function itemKey(label: string, taken: Set<string>): string {
  const stem = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36) || 'item';
  let key = stem;
  for (let n = 2; taken.has(key); n++) key = `${stem}_${n}`;
  return key;
}

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote every cell; neutralize spreadsheet formulas.
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
};

/** OSHA/EPA audit export: one row per safety log. */
export function logsToCsv(logs: SafetyLog[]): string {
  const header = ['Submitted at', 'Job', 'Customer', 'Address', 'Technician', 'Submitted by', 'Products', 'EPA/ID numbers', 'Checklists', 'Items confirmed', 'PPE photo', 'Notes', 'Log ID'];
  const rows = logs.map(l => {
    const confirmed = l.checklists.flatMap(c => c.items.filter(i => l.responses?.[c.id]?.[i.key]).map(i => `${c.name}: ${i.label}`));
    return [
      l.submitted_at,
      l.job_id,
      l.customer_name,
      l.property_address,
      l.technician_email,
      l.submitted_by_email,
      l.products.map(p => `${p.trade_name} (${p.code})`).join('; '),
      l.products.map(p => p.identifier_value).filter(Boolean).join('; '),
      l.checklists.map(c => `${c.name} v${c.version}`).join('; '),
      confirmed.join('; '),
      l.has_ppe_photo ? 'yes' : 'no',
      l.notes,
      l.id,
    ];
  });
  return [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
