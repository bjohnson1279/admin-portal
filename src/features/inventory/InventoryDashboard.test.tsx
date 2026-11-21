import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import InventoryDashboard from './InventoryDashboard';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('InventoryDashboard', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('renders inventory items from API', async () => {
    const mockItems = [
      { id: '1', name: 'Premium Filters', sku: 'FLT-001', quantity: 5, minimumThreshold: 10, unit_cost: 25.50 },
      { id: '2', name: 'Standard Filters', sku: 'FLT-002', quantity: 20, minimumThreshold: 10, unit_cost: 15.00 }
    ];

    (axios.get as any).mockImplementation((url: string) => {
      if (url.includes('/inventory/items')) return Promise.resolve({ data: mockItems });
      if (url.includes('/inventory/purchase-orders')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <InventoryDashboard />
      </QueryClientProvider>
    );

    expect(screen.getByText(/Inventory Management/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Premium Filters')).toBeInTheDocument();
      expect(screen.getByText('Standard Filters')).toBeInTheDocument();
    });
  });

  it('can open the draft PO and submit', async () => {
    const mockItems = [
      { id: '1', name: 'Premium Filters', sku: 'FLT-001', quantity: 5, minimumThreshold: 10, unit_cost: 25.50 }
    ];

    (axios.get as any).mockImplementation((url: string) => {
      if (url.includes('/inventory/items')) return Promise.resolve({ data: mockItems });
      if (url.includes('/inventory/purchase-orders')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: {} });
    });
    (axios.post as any).mockResolvedValueOnce({
      data: { id: 'po-1', itemId: '1', quantity: 20, status: 'draft' },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <InventoryDashboard />
      </QueryClientProvider>
    );

    // Click Draft PO
    const draftBtn = await screen.findByText('Draft PO');
    fireEvent.click(draftBtn);

    // Submit
    const confirmBtn = await screen.findByText('Confirm Draft');
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith('/api/v1/inventory/purchase-orders', {
        itemId: '1',
        quantity: 20,
      });
    });
  });
});
