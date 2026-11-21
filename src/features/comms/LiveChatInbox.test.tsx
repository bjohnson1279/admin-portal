import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from '../../auth/apiClient';
import LiveChatInbox from './LiveChatInbox';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

describe('LiveChatInbox', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('loads conversations, applies a canned response, and sends a reply', async () => {
    const conv = {
      id: 'conv-1',
      tenantId: 't-1',
      customerId: 'cust-1',
      customer: { id: 'cust-1', name: 'Olivia Grant', email: 'olivia@example.com' },
      status: 'WAITING_ON_AGENT',
      subject: 'Arrival Window',
      lastMessageAt: '2026-11-21T10:00:00Z',
      unreadCount: 1,
      messages: [
        {
          id: 'm-1',
          senderType: 'CUSTOMER',
          senderName: 'Olivia Grant',
          messageText: 'Is the tech nearby?',
          isRead: false,
          createdAt: '2026-11-21T10:00:00Z',
        },
      ],
    };

    (axios.get as any).mockImplementation((url: string) => {
      if (url.includes('/canned-responses')) {
        return Promise.resolve({
          data: [{ id: 'cr-1', shortcut: '/eta', title: 'Tech ETA', category: 'GENERAL', content: 'Your technician is 10 minutes away.' }],
        });
      }
      if (url.includes('/conversations/conv-1')) return Promise.resolve({ data: conv });
      return Promise.resolve({ data: [conv] });
    });
    (axios.post as any).mockResolvedValueOnce({ data: { id: 'm-2' } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <LiveChatInbox />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(
      () => {
        expect(screen.getByText('Is the tech nearby?')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    fireEvent.click(screen.getByRole('button', { name: /Canned Responses/i }));
    fireEvent.click(await screen.findByText('Tech ETA'));
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        '/api/v1/comms/chat/conversations/conv-1/messages',
        expect.objectContaining({
          senderType: 'CSR',
          messageText: 'Your technician is 10 minutes away.',
        })
      );
    });
  });
});
