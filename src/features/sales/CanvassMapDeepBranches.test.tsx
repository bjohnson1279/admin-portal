import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CanvassMap from './CanvassMap';
import apiClient from '../../auth/apiClient';

let mapClickHandler: ((e: { latlng: { lat: number; lng: number } }) => void) | null = null;

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div data-testid="canvass-map-container">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }: any) => <div data-testid="map-marker">{children}</div>,
  Popup: ({ children }: any) => <div data-testid="map-popup">{children}</div>,
  Polygon: ({ children, eventHandlers }: any) => (
    <div data-testid="map-polygon" onClick={() => eventHandlers?.click?.()}>
      {children}
    </div>
  ),
  Tooltip: ({ children }: any) => <div>{children}</div>,
  CircleMarker: ({ children }: any) => <div data-testid="map-circle">{children}</div>,
  useMapEvents: (handlers: any) => {
    mapClickHandler = handlers?.click || null;
    return null;
  },
}));

vi.mock('leaflet/dist/leaflet.css', () => ({}));
vi.mock('leaflet', () => ({
  default: {
    Icon: { Default: { prototype: {}, mergeOptions: vi.fn() } },
    divIcon: vi.fn(() => ({})),
  },
}));

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

function renderMap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <CanvassMap />
    </QueryClientProvider>
  );
}

describe('CanvassMap Deep Interactive Branch Coverage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mapClickHandler = null;
  });

  it('renders pins, territories, DNK markers, fallback pest risk heatmap, toggles layers, and loads territory analytics', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/sales/pins')) {
        return Promise.resolve({
          data: [
            { id: 'p1', lat: 39.78, lng: -89.65, status: 'SOLD', notes: 'Signed', salesRep: { email: 'rep@ex.com' } },
            { id: 'p2', lat: 39.79, lng: -89.66, status: 'NOT_HOME' },
            { id: 'p3', lat: 39.80, lng: -89.67, status: 'NOT_INTERESTED' },
            { id: 'p4', lat: 39.81, lng: -89.68, status: 'PITCHED' },
            { id: 'p5', lat: 39.82, lng: -89.69, status: 'OTHER' },
          ],
        } as any);
      }
      if (url.includes('/sales/territories/t1/analytics')) {
        return Promise.resolve({
          data: {
            territoryId: 't1',
            territoryName: 'North Zone',
            totalDoorsKnocked: 40,
            dealsClosed: 12,
            quotaTarget: 20,
            quotaAttainmentPercent: 60,
            leadsPitched: 25,
            notHomeCount: 10,
            notInterestedCount: 5,
            doNotKnockCount: 2,
            penetrationRate: 30,
          },
        } as any);
      }
      if (url.includes('/compliance/do-not-knock')) {
        return Promise.resolve({
          data: [
            { id: 'dnk-1', address: '999 Private Way', lat: 39.781, lng: -89.651, reason: 'LEGAL_NOTICE', notes: 'Do not enter' },
          ],
        } as any);
      }
      if (url.includes('/sales/territories')) {
        return Promise.resolve({
          data: [
            {
              id: 't1',
              name: 'North Zone',
              quotaTarget: 20,
              color: '#3b82f6',
              assignedRep: { id: 'r1', email: 'rep@ex.com' },
              coordinates: [[39.78, -89.65], [39.79, -89.65], [39.79, -89.66]],
            },
          ],
        } as any);
      }
      if (url.includes('/analytics/pest-risk/heatmap')) {
        return Promise.reject(new Error('offline heatmap'));
      }
      return Promise.resolve({ data: [] } as any);
    });
    vi.mocked(apiClient.delete).mockResolvedValue({ data: { ok: true } } as any);

    renderMap();

    await waitFor(() => {
      expect(screen.getByText('Territories (1)')).toBeInTheDocument();
      expect(screen.getByText('Pins (5)')).toBeInTheDocument();
      expect(screen.getByText('DNK (1)')).toBeInTheDocument();
      expect(screen.getByText('Pest Risk (2)')).toBeInTheDocument();
    });

    // Click territory polygon to select it and load analytics
    fireEvent.click(screen.getByTestId('map-polygon'));
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/api/v1/sales/territories/t1/analytics');
    });

    // Toggle all 4 layers off and back on
    fireEvent.click(screen.getByTitle('Toggle Territories Layer'));
    fireEvent.click(screen.getByTitle('Toggle Canvass Pins'));
    fireEvent.click(screen.getByTitle('Toggle Do Not Knock'));
    fireEvent.click(screen.getByTitle('Toggle AI Pest Risk Heatmap'));
    fireEvent.click(screen.getByTitle('Toggle Territories Layer'));
  });

  it('draws a 3-point territory polygon, saves via POST, and creates a Do-Not-Knock record', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as any);
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'new-1' } } as any);

    renderMap();
    await waitFor(() => {
      expect(screen.getByTestId('canvass-map-container')).toBeInTheDocument();
    });

    // Start drawing, cancel, start again, add 3 vertices via mapClickHandler
    fireEvent.click(screen.getByRole('button', { name: /Draw Territory/i }));
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    fireEvent.click(screen.getByRole('button', { name: /Draw Territory/i }));
    act(() => {
      mapClickHandler?.({ latlng: { lat: 39.78, lng: -89.65 } });
      mapClickHandler?.({ latlng: { lat: 39.79, lng: -89.65 } });
      mapClickHandler?.({ latlng: { lat: 39.79, lng: -89.66 } });
    });

    const finishBtn = screen.getByRole('button', { name: /Finish/i });
    expect(finishBtn).toBeEnabled();
    fireEvent.click(finishBtn);

    // Fill territory modal & submit
    const terrForm = document.querySelector('form')!;
    const nameInput = terrForm.querySelector('input[type="text"]') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'West Side' } });
    fireEvent.submit(terrForm);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/v1/sales/territories',
        expect.objectContaining({ name: 'West Side', coordinates: [[39.78, -89.65], [39.79, -89.65], [39.79, -89.66]] })
      );
    });

    // Open Do Not Knock modal & submit
    fireEvent.click(screen.getByRole('button', { name: /\+ Do Not Knock/i }));
    const dnkForm = document.querySelector('form')!;
    const dnkAddr = dnkForm.querySelector('input[type="text"]') as HTMLInputElement;
    fireEvent.change(dnkAddr, { target: { value: '500 Quiet Rd' } });
    fireEvent.submit(dnkForm);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/v1/sales/territories/compliance/do-not-knock',
        expect.objectContaining({ address: '500 Quiet Rd' })
      );
    });
  });
});
