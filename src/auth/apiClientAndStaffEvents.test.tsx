import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import api, { apiFetch } from './apiClient';
import { setSession, accessToken } from './session';
import { useStaffEvents } from './useStaffEvents';

function EventsHarness() {
  useStaffEvents();
  return <div data-testid="events-harness" />;
}

describe('Admin Portal apiClient & useStaffEvents deep branches', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    setSession();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    setSession();
  });

  it('apiClient axios interceptors & apiFetch: injects/removes Bearer token and clears session on 401', async () => {
    // Request interceptor with and without token
    const reqHandler = (api.interceptors.request as any).handlers[0].fulfilled;
    const headersMap = new Map<string, string>();
    const fakeHeaders = {
      set: (k: string, v: string) => headersMap.set(k, v),
      delete: (k: string) => headersMap.delete(k),
    };

    setSession('jwt-abc');
    reqHandler({ headers: fakeHeaders });
    expect(headersMap.get('Authorization')).toBe('Bearer jwt-abc');

    setSession();
    reqHandler({ headers: fakeHeaders });
    expect(headersMap.has('Authorization')).toBe(false);

    // Response interceptor: pass-through, 401 clears session, 500 keeps session
    const resFulfilled = (api.interceptors.response as any).handlers[0].fulfilled;
    const resRejected = (api.interceptors.response as any).handlers[0].rejected;
    expect(resFulfilled({ status: 200 })).toEqual({ status: 200 });

    setSession('jwt-keep');
    await expect(resRejected({ response: { status: 500 } })).rejects.toEqual({ response: { status: 500 } });
    expect(accessToken()).toBe('jwt-keep');

    await expect(resRejected({ response: { status: 401 } })).rejects.toEqual({ response: { status: 401 } });
    expect(accessToken()).toBeNull();

    // apiFetch: sets Authorization header when signed in, clears session on 401
    setSession('jwt-fetch');
    global.fetch = vi.fn().mockResolvedValueOnce({ status: 200, ok: true }) as any;
    await apiFetch('/api/v1/test');
    const firstCallHeaders = (global.fetch as any).mock.calls[0][1].headers as Headers;
    expect(firstCallHeaders.get('Authorization')).toBe('Bearer jwt-fetch');

    global.fetch = vi.fn().mockResolvedValueOnce({ status: 401, ok: false }) as any;
    await apiFetch('/api/v1/test');
    expect(accessToken()).toBeNull();

    // apiFetch when signed out strips any existing Authorization header
    global.fetch = vi.fn().mockResolvedValueOnce({ status: 200, ok: true }) as any;
    await apiFetch('/api/v1/test', { headers: { Authorization: 'Bearer stale' } });
    const thirdCallHeaders = (global.fetch as any).mock.calls[0][1].headers as Headers;
    expect(thirdCallHeaders.get('Authorization')).toBeNull();
  });

  it('useStaffEvents: parses SSE sms_received, tech_updated, ignores malformed JSON, handles non-ok & abort', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const techEvents: any[] = [];
    const onTech = (e: Event) => techEvents.push((e as CustomEvent).detail);
    window.addEventListener('tech_updated', onTech);

    const encoder = new TextEncoder();
    const chunks = [
      encoder.encode('event: sms_received\r\ndata: {"from":"+1555"}\r\n\r\n'),
      encoder.encode('data: {"type":"tech_updated","payload":{"id":"t1","lat":40.7}}\n\n'),
      encoder.encode('data: {not-valid-json}\n\n'),
    ];
    let idx = 0;
    const reader = {
      read: vi.fn(async () => {
        if (idx < chunks.length) return { done: false, value: chunks[idx++] };
        return { done: true, value: undefined };
      }),
    };

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      body: { getReader: () => reader },
    }) as any;

    const { unmount } = render(<EventsHarness />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('New SMS received!'));
    await waitFor(() => expect(techEvents).toEqual([{ id: 't1', lat: 40.7 }]));
    unmount();
    window.removeEventListener('tech_updated', onTech);

    // Non-ok response returns early cleanly
    global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 503, body: null }) as any;
    const second = render(<EventsHarness />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    second.unmount();
  });
});
