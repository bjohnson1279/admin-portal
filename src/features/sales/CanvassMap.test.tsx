import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CanvassMap from './CanvassMap';
import apiClient from '../../auth/apiClient';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div data-testid="canvass-map-container">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }: any) => <div>{children}</div>,
  Popup: ({ children }: any) => <div>{children}</div>,
  Polygon: ({ children }: any) => <div>{children}</div>,
  Tooltip: ({ children }: any) => <div>{children}</div>,
  CircleMarker: ({ children }: any) => <div>{children}</div>,
  useMapEvents: () => null,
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

describe('CanvassMap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders interactive territory & canvassing map with fetched data', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CanvassMap />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('canvass-map-container')).toBeInTheDocument();
    });
  });
});
