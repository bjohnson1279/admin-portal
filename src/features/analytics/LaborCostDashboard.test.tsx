import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiFetch } from '../../auth/apiClient';
import { LaborCostDashboard } from './LaborCostDashboard';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('LaborCostDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders technician labor hours and job counts', async () => {
    (apiFetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { technician: 'tech1@example.com', totalOnSiteMinutes: 150, totalDriveMinutes: 45, jobsCount: 4 },
      ],
    });

    render(<LaborCostDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Labor Cost & Efficiency Analytics')).toBeInTheDocument();
      expect(screen.getByText('tech1@example.com')).toBeInTheDocument();
      expect(screen.getByText('2.5 hrs')).toBeInTheDocument();
      expect(screen.getByText('0.8 hrs')).toBeInTheDocument();
    });
  });

  it('displays error message when API fails', async () => {
    (apiFetch as any).mockResolvedValueOnce({ ok: false });

    render(<LaborCostDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/Failed to fetch labor costs/i)).toBeInTheDocument();
    });
  });
});
