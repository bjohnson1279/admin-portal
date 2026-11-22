import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Layout from './Layout';
import { setSession } from '../../auth/session';

vi.mock('../../auth/useStaffEvents', () => ({
  useStaffEvents: vi.fn(),
}));

vi.mock('../../auth/session', () => ({
  setSession: vi.fn(),
}));

describe('Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sidebar navigation, active route header, children, and sign-out action', () => {
    render(
      <MemoryRouter initialEntries={['/inventory']}>
        <Layout>
          <div data-testid="page-body">Inventory Body</div>
        </Layout>
      </MemoryRouter>
    );

    expect(screen.getByText('CRM Admin')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Inventory & EPA' })).toBeInTheDocument();
    expect(screen.getByTestId('page-body')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Marketing Campaigns/i })).toHaveAttribute('href', '/marketing');
    expect(screen.getByRole('link', { name: /Live Tech Map/i })).toHaveAttribute('href', '/dispatch/live');
    expect(screen.getByRole('link', { name: /Quotes/i })).toHaveAttribute('href', '/finance/quotes');
    expect(screen.getByRole('link', { name: /ERP Sync/i })).toHaveAttribute('href', '/finance/erp-sync');
    expect(screen.getByRole('link', { name: /NPS Satisfaction/i })).toHaveAttribute('href', '/analytics/nps');

    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    expect(setSession).toHaveBeenCalledTimes(1);
  });
});
