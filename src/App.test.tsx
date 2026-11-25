import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import App from './App';

vi.mock('./auth/AuthGate', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div data-testid="auth-gate">{children}</div>,
}));
vi.mock('./components/layout/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div data-testid="layout">{children}</div>,
}));
vi.mock('./features/dashboard/Dashboard', () => ({ default: () => <div>Admin Dashboard Mock</div> }));
vi.mock('./features/playbooks/PlaybookWorkspace', () => ({ default: () => <div>Playbooks Route Mock</div> }));
vi.mock('./features/profitability/ProfitabilityWorkspace', () => ({ default: () => <div>Profitability Route Mock</div> }));

afterEach(cleanup);

describe('Admin Portal App routing', () => {
  it('renders Dashboard at / and feature workspaces at /playbooks and /profitability', () => {
    window.history.pushState({}, '', '/');
    const r1 = render(<App />);
    expect(screen.getByText('Admin Dashboard Mock')).toBeTruthy();
    r1.unmount();

    window.history.pushState({}, '', '/playbooks');
    const r2 = render(<App />);
    expect(screen.getByText('Playbooks Route Mock')).toBeTruthy();
    r2.unmount();

    window.history.pushState({}, '', '/profitability');
    render(<App />);
    expect(screen.getByText('Profitability Route Mock')).toBeTruthy();
  });
});
