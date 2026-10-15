import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { accessToken, sessionEvent, setSession } from './session';

export default function AuthGate({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(accessToken);
  const [verified, setVerified] = useState<string>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const location = useLocation();
  const cache = useQueryClient();
  useEffect(() => {
    const changed = () => { cache.clear(); setVerified(undefined); setToken(accessToken()); };
    window.addEventListener(sessionEvent, changed);
    return () => window.removeEventListener(sessionEvent, changed);
  }, [cache]);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setError('');
    fetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(async response => {
        if ([401, 403].includes(response.status)) { setSession(); return; }
        if (!response.ok) throw new Error('Unable to verify your session. Please retry.');
        const body = await response.json();
        if (!body.user?.id) throw new Error('Unable to verify your session. Please retry.');
        if (!controller.signal.aborted) setVerified(token);
      }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    const timer = window.setInterval(() => {
      try { if (JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 <= Date.now()) setSession(); }
      catch { setSession(); }
    }, 1000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [token, attempt]);
  if (!token) return location.pathname === '/login' ? <Login /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (verified !== token) return <main className="p-8" aria-live="polite">{error || 'Checking your session…'}{error && <button className="ml-4 underline" onClick={() => setAttempt(n => n + 1)}>Retry</button>}</main>;
  if (location.pathname === '/login') return <Navigate to={location.state?.from?.startsWith('/') && !location.state.from.startsWith('//') && location.state.from !== '/login' ? location.state.from : '/'} replace />;
  return <>{children}</>;
}
function Login() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!response.ok) throw new Error(response.status === 429 ? 'Too many attempts. Please try again later.' : response.status === 401 ? 'Invalid email or password.' : 'Sign-in is unavailable. Please try again.');
      const body = await response.json();
      if (typeof body.token !== 'string' || !body.token) throw new Error('Sign-in returned an invalid session.');
      setPassword(''); setSession(body.token);
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center bg-gray-50 p-6"><form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl bg-white p-8 shadow">
    <h1 className="text-2xl font-bold">Sign in to CRM Admin</h1>
    <div><label htmlFor="email" className="block mb-1">Email</label><input id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded p-2" /></div>
    <div><label htmlFor="password" className="block mb-1">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full border rounded p-2" /></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button disabled={busy} className="w-full rounded bg-slate-900 p-3 text-white disabled:opacity-50">{busy ? 'Signing in…' : 'Sign in'}</button>
  </form></main>;
}
