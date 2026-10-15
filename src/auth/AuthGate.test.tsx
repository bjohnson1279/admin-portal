import { render, screen, waitFor, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import AuthGate from './AuthGate';
import { setSession } from './session';
import { apiFetch } from './apiClient';
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function show(path: string) {
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><AuthGate><p>Protected workspace</p></AuthGate></MemoryRouter></QueryClientProvider>);
}
test.each(['/', '/calendar', '/customers', '/inspections', '/devices', '/catalog', '/unknown'])('signed-out %s shows login without requesting protected data', async path => {
  show(path);
  expect(await screen.findByRole('heading', { name: 'Sign in to CRM Admin' })).toBeInTheDocument();
  expect(screen.queryByText('Protected workspace')).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});
test('a rejected stored session cannot mount protected pages', async () => {
  sessionStorage.setItem('crm_access_token', 'invalid');
  fetchMock.mockResolvedValue({ status: 401, ok: false });
  show('/calendar');
  expect(screen.queryByText('Protected workspace')).not.toBeInTheDocument();
  expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  expect(sessionStorage.getItem('crm_access_token')).toBeNull();
});
test('sign-in verifies the session, opens the intended page, and sign-out hides it', async () => {
  const token = 'header.' + btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 })) + '.signature';
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ token }) }).mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ user: { id: 'staff' } }) });
  show('/customers');
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'staff@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Protected workspace')).toBeInTheDocument();
  act(() => setSession());
  expect(await screen.findByLabelText('Password')).toBeInTheDocument();
});
test('API requests attach the shared token and expire the session on 401', async () => {
  sessionStorage.setItem('crm_access_token', 'session-token');
  fetchMock.mockResolvedValue({ status: 401 });
  await apiFetch('/api/v1/customers');
  expect(fetchMock.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer session-token');
  await waitFor(() => expect(sessionStorage.getItem('crm_access_token')).toBeNull());
});
