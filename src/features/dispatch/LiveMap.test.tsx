import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import LiveMap from './LiveMap';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe('LiveMap', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    window.alert = vi.fn();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('displays active technicians and dispatches nearest tech on emergency triage', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: [
        {
          id: 'tech-1',
          status: 'active',
          currentLocationLat: 34.05,
          currentLocationLng: -118.24,
          user: { firstName: 'Carlos', lastName: 'Mendez' },
        },
      ],
    });
    (axios.post as any).mockResolvedValueOnce({ data: { message: 'Dispatched Carlos' } });

    render(
      <QueryClientProvider client={queryClient}>
        <LiveMap />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Carlos Mendez')).toBeInTheDocument();
      expect(screen.getByText('En Route')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Enter Property ID...'), {
      target: { value: 'prop-emergency-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Dispatch Nearest Tech/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        '/api/v1/dispatch/emergency',
        expect.objectContaining({ propertyId: 'prop-emergency-1' })
      );
    });
  });

  it('shows progress while an emergency dispatch is pending', async () => {
    let finish!: (value: unknown) => void;
    (axios.get as any).mockResolvedValue({ data: [] });
    (axios.post as any).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));

    render(
      <QueryClientProvider client={queryClient}>
        <LiveMap />
      </QueryClientProvider>
    );

    fireEvent.change(await screen.findByPlaceholderText('Enter Property ID...'), { target: { value: 'prop-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Dispatch Nearest Tech/i }));

    expect(await screen.findByRole('button', { name: /Finding Tech/i })).toBeInTheDocument();

    finish({ data: { message: 'Dispatched' } });
    expect(await screen.findByRole('button', { name: /Dispatch Nearest Tech/i })).toBeInTheDocument();
  });
});
