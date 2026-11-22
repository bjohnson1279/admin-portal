import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DispatchRoutingMap from './DispatchRoutingMap';
import { apiFetch } from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('DispatchRoutingMap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('triggers auto-schedule and commits proposed schedule on confirmation', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ json: async () => [{ jobId: 'j-1', techId: 't-1' }] } as any)
      .mockResolvedValueOnce({ ok: true } as any);

    render(<DispatchRoutingMap />);

    expect(screen.getByText('Dispatch Routing Map')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Optimize Routes/i }));
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('OSRM Routing Service'));

    fireEvent.click(screen.getByRole('button', { name: /Auto-Schedule Remaining Jobs/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/api/v1/dispatch/auto-schedule', { method: 'POST' });
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/v1/dispatch/commit-schedule',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });
});
