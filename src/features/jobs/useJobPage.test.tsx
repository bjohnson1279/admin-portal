import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useJobPage, JobPageControls } from './useJobPage';
import { fetchJobPage } from './jobPages';

vi.mock('./jobPages', () => ({
  fetchJobPage: vi.fn(),
}));

function PageHarness({ params = {} }: { params?: Record<string, unknown> }) {
  const result = useJobPage('board', params);
  return <JobPageControls result={result} />;
}

describe('useJobPage & JobPageControls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates forward and backward using cursor stack and renders error retry state', async () => {
    vi.mocked(fetchJobPage)
      .mockResolvedValueOnce({ items: [{ id: 'j1' }] as any, hasMore: true, nextCursor: 'cur-2', limit: 25 })
      .mockResolvedValueOnce({ items: [{ id: 'j2' }] as any, hasMore: false, nextCursor: null, limit: 25 })
      .mockResolvedValueOnce({ items: [{ id: 'j1' }] as any, hasMore: true, nextCursor: 'cur-2', limit: 25 });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <PageHarness params={{ status: 'scheduled' }} />
      </QueryClientProvider>
    );

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Page 1 · 1 jobs'));
    fireEvent.click(screen.getByRole('button', { name: 'Next jobs' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Page 2 · 1 jobs'));
    expect(vi.mocked(fetchJobPage)).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'scheduled', cursor: 'cur-2' }),
      expect.any(AbortSignal)
    );

    fireEvent.click(screen.getByRole('button', { name: 'Previous jobs' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Page 1 · 1 jobs'));
  });

  it('displays error alert with retry button on fetch failure', async () => {
    vi.mocked(fetchJobPage).mockRejectedValueOnce(new Error('Network down'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <PageHarness />
      </QueryClientProvider>
    );
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
