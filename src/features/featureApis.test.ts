import { describe, it, expect, beforeEach, vi } from 'vitest';
import { callbackApi, CallbackHttpError, watchCallbacks } from './callbacks/callbackApi';
import { catalogApi, CatalogError } from './catalog/catalogApi';
import { commercialApi, CommercialError } from './commercial/commercialApi';
import { deviceApi, DeviceError } from './devices/deviceApi';
import { inspectionApi, InspectionError } from './inspections/inspectionApi';
import { playbookApi, PlaybookError } from './playbooks/playbookApi';
import { profitabilityApi, ProfitabilityError } from './profitability/profitabilityApi';
import { recurringApi, RecurringError } from './recurring/recurringApi';

const jwt = (id = 'mgr-1', tenantId = 'tenant-1') =>
  `h.${btoa(JSON.stringify({ id, tenantId })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`;

describe('Admin Portal feature API clients', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('covers callbackApi GET/POST/error/offline cache and watchCallbacks SSE', async () => {
    await expect(callbackApi('/settings')).rejects.toBeInstanceOf(CallbackHttpError);
    sessionStorage.setItem('crm_access_token', jwt());
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ items: [{ id: 'cb-1' }] }),
    } as Response);

    expect(await callbackApi('/?state=open')).toEqual({ items: [{ id: 'cb-1' }] });
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    expect(await callbackApi('/?state=open')).toEqual({ items: [{ id: 'cb-1' }] });

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ error: 'Denied' }),
    } as Response);
    await expect(callbackApi('/cb-1', { x: 1 })).rejects.toMatchObject({ status: 403, message: 'Denied' });

    const changed = vi.fn();
    const ctrl = new AbortController();
    const chunks = [new TextEncoder().encode('event: callbacks\ndata: {}\n\n')];
    let i = 0;
    const releaseLock = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      body: {
        getReader: () => ({
          read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
          releaseLock,
        }),
      },
    } as unknown as Response);
    await watchCallbacks(ctrl.signal, changed);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(releaseLock).toHaveBeenCalledTimes(1);
  });

  const clients = [
    { name: 'catalogApi', fn: catalogApi, Err: CatalogError, prefix: '/catalog' },
    { name: 'commercialApi', fn: commercialApi, Err: CommercialError, prefix: '/commercial' },
    { name: 'deviceApi', fn: deviceApi, Err: DeviceError, prefix: '/devices' },
    { name: 'inspectionApi', fn: inspectionApi, Err: InspectionError, prefix: '/inspections' },
    { name: 'playbookApi', fn: playbookApi, Err: PlaybookError, prefix: '/playbooks' },
    { name: 'profitabilityApi', fn: profitabilityApi, Err: ProfitabilityError, prefix: '/profitability' },
    { name: 'recurringApi', fn: recurringApi, Err: RecurringError, prefix: '/recurring' },
  ] as const;

  for (const { name, fn, Err, prefix } of clients) {
    describe(name, () => {
      it('rejects unauthenticated requests with 401', async () => {
        await expect(fn('/settings')).rejects.toBeInstanceOf(Err);
        await expect(fn('/settings')).rejects.toMatchObject({ status: 401 });
      });

      it('executes GET and POST requests and parses JSON', async () => {
        sessionStorage.setItem('crm_access_token', 'tok-1');
        const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ ok: true }),
        } as Response);

        expect(await fn('/settings')).toEqual({ ok: true });
        expect(spy).toHaveBeenCalledWith(expect.stringContaining(prefix + '/settings'), expect.objectContaining({ method: 'GET' }));

        expect(await fn('/action', { flag: true })).toEqual({ ok: true });
        expect(spy).toHaveBeenLastCalledWith(
          expect.stringContaining(prefix + '/action'),
          expect.objectContaining({ method: 'POST', body: JSON.stringify({ flag: true }) })
        );
      });

      it('maps network errors to status 0 and non-OK responses to typed errors', async () => {
        sessionStorage.setItem('crm_access_token', 'tok-1');
        vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
        await expect(fn('/settings')).rejects.toMatchObject({ status: 0 });

        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: async () => ({ detail: 'Conflict' }),
        } as Response);
        await expect(fn('/settings')).rejects.toMatchObject({ status: 409, message: 'Conflict' });
      });
    });
  }
});
