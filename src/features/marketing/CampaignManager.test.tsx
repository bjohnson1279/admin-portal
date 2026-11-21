import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CampaignManager from './CampaignManager';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

describe('CampaignManager', () => {
  it('renders campaigns from API', async () => {
    // Setup mock response
    const mockCampaigns = [
      { id: '1', name: 'Summer Special', status: 'active', budget: 500, start_date: '2026-06-01' },
      { id: '2', name: 'Winter Promo', status: 'draft', budget: 200, start_date: '2026-11-01' }
    ];
    
    (axios.get as any).mockResolvedValueOnce({
      data: mockCampaigns,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <CampaignManager />
      </QueryClientProvider>
    );

    // Verify loading state or initial render
    expect(screen.getByText('Campaign Manager')).toBeInTheDocument();

    // Verify the items eventually appear
    await waitFor(() => {
      expect(screen.getByText('Summer Special')).toBeInTheDocument();
      expect(screen.getByText('Winter Promo')).toBeInTheDocument();
    });
  });

  it('can open the create campaign modal and submit', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: [], // initially empty
    });

    render(
      <QueryClientProvider client={queryClient}>
        <CampaignManager />
      </QueryClientProvider>
    );

    // Open modal
    const createBtn = await screen.findByText('New Campaign');
    fireEvent.click(createBtn);

    expect(screen.getByText('New Campaign')).toBeInTheDocument();

    // Fill form
    const nameInput = screen.getByLabelText(/Campaign Name/i);
    fireEvent.change(nameInput, { target: { value: 'New Test Campaign' } });

    // Submit
    (axios.post as any).mockResolvedValueOnce({
      data: { id: '3', name: 'New Test Campaign', status: 'draft' },
    });

    const submitBtn = screen.getByRole('button', { name: /^Save$/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      // The mock should be called with POST
      expect(axios.post).toHaveBeenCalledWith('/api/v1/marketing/campaigns', expect.objectContaining({
        name: 'New Test Campaign',
      }));
    });
  });
});
