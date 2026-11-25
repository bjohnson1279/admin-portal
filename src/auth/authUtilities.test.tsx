import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { accessToken, setSession, sessionEvent } from './session';
import api, { apiFetch } from './apiClient';
import { useStaffEvents } from './useStaffEvents';

function EventsHarness() {
  useStaffEvents();
  return <div>Events Active</div>;
}

describe('Admin Portal auth utilities (session, apiClient, useStaffEvents)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sets and clears sessionStorage token and dispatches sessionEvent', () => {
    const events: Event[] = [];
    const listener = (e: Event) => events.push(e);
    window.addEventListener(sessionEvent, listener);
    localStorage.setItem('token', 'legacy');

    setSession('tok-123');
    expect(accessToken()).toBe('tok-123');
    expect(localStorage.getItem('token')).toBeNull();
    expect(events).toHaveLength(1);

    setSession();
    expect(accessToken()).toBeNull();
    expect(events).toHaveLength(2);
    window.removeEventListener(sessionEvent, listener);
  });

  it('apiFetch attaches Bearer token when present and clears session on 401', async () => {
    setSession('tok-abc');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ status: 200 } as Response);
    await apiFetch('/api/v1/test');
    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer tok-abc');

    fetchMock.mockResolvedValueOnce({ status: 401 } as Response);
    await apiFetch('/api/v1/test');
    expect(accessToken()).toBeNull();
  });

  it('axios interceptors attach Authorization header and clear session on 401 error', async () => {
    setSession('tok-ax');
    const reqHandler = (api.interceptors.request as any).handlers[0].fulfilled;
    const hdrs = { set: vi.fn(), delete: vi.fn() };
    reqHandler({ headers: hdrs });
    expect(hdrs.set).toHaveBeenCalledWith('Authorization', 'Bearer tok-ax');

    setSession();
    reqHandler({ headers: hdrs });
    expect(hdrs.delete).toHaveBeenCalledWith('Authorization');

    setSession('tok-ax');
    const resReject = (api.interceptors.response as any).handlers[0].rejected;
    await expect(resReject({ response: { status: 401 } })).rejects.toBeTruthy();
    expect(accessToken()).toBeNull();
  });

  it('useStaffEvents parses SSE stream for sms_received and tech_updated events', async () => {
    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const techEvents: CustomEvent[] = [];
    const onTech = (e: Event) => techEvents.push(e as CustomEvent);
    window.addEventListener('tech_updated', onTech);

    const payload =
      'event: sms_received\ndata: {"from":"555"}\n\n' +
      'event: tech_updated\ndata: {"payload":{"id":"t1","status":"en_route"}}\n\n';
    const chunks = [new TextEncoder().encode(payload)];
    let i = 0;
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      body: {
        getReader: () => ({
          read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
        }),
      },
    } as unknown as Response);

    const { unmount } = render(<EventsHarness />);
    await act(async () => {
      await new Promise(r => setTimeout(r, 15));
    });

    expect(alertMock).toHaveBeenCalledWith('New SMS received!');
    expect(techEvents).toHaveLength(1);
    expect(techEvents[0].detail).toEqual({ id: 't1', status: 'en_route' });

    unmount();
    window.removeEventListener('tech_updated', onTech);
  });
});
