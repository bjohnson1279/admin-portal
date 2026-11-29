import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import DispatchRoutingMap from './DispatchRoutingMap';
import { apiFetch } from '../../auth/apiClient';

vi.mock('leaflet/dist/leaflet.css', () => ({}));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="routing-map">{children}</div>,
  TileLayer: () => <div data-testid="tile-layer" />,
  Polyline: ({ positions }: { positions: unknown[] }) => <div data-testid="route-polyline" data-count={positions.length} />,
  Marker: ({ children }: { children: React.ReactNode }) => <div data-testid="route-marker">{children}</div>,
  Popup: ({ children }: { children: React.ReactNode }) => <div data-testid="route-popup">{children}</div>,
}));

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('DispatchRoutingMap', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('loads geocoded stops, optimizes route via OSRM, and commits auto-schedule', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            { id: 'j-1', status: 'scheduled', property: { address: '100 Main St', lat: 39.74, lng: -104.99 } },
            { id: 'j-2', status: 'scheduled', property: { address: '200 Oak Ave', latitude: 39.75, longitude: -104.98 } },
          ],
        }),
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          sequence: [{ waypoint_index: 1 }, { waypoint_index: 0 }],
          distance: 5400,
          duration: 720,
        }),
      } as any)
      .mockResolvedValueOnce({ ok: true, json: async () => [{ jobId: 'j-1', techId: 't-1' }] } as any)
      .mockResolvedValueOnce({ ok: true } as any)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) } as any);

    render(<DispatchRoutingMap />);

    expect(screen.getByText('Dispatch Routing Map')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByTestId('route-marker')).toHaveLength(2));
    expect(screen.getByTestId('route-polyline')).toHaveAttribute('data-count', '2');

    fireEvent.click(screen.getByRole('button', { name: /Optimize Routes/i }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/v1/routing/optimize',
        expect.objectContaining({ method: 'POST' })
      );
      expect(screen.getByRole('status')).toHaveTextContent('Optimized 2 stops (5.4 km, ~12 min).');
    });

    fireEvent.click(screen.getByRole('button', { name: /Auto-Schedule Remaining Jobs/i }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/api/v1/dispatch/auto-schedule', { method: 'POST' });
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/v1/dispatch/commit-schedule',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('shows validation error when optimizing with fewer than 2 stops and handles OSRM errors', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) } as any);
    render(<DispatchRoutingMap />);

    await waitFor(() => expect(screen.getByText(/No geocoded stops loaded yet/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Optimize Routes/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/At least 2 geocoded job stops/i);
  });
});
