import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

const { mockAxiosGet, mockFetchJobPage } = vi.hoisted(() => ({
  mockAxiosGet: vi.fn(),
  mockFetchJobPage: vi.fn(),
}));

vi.mock('../auth/apiClient', () => ({
  default: { get: mockAxiosGet },
}));

vi.mock('./jobs/jobPages', () => ({
  fetchJobPage: mockFetchJobPage,
}));

import CustomerDirectory from './customers/CustomerDirectory';
import JobBoard from './jobs/JobBoard';

function wrapAll(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Admin Portal CustomerDirectory, JobBoard & useJobPage deep branches', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('CustomerDirectory: renders loading state then customer cards with links', async () => {
    mockAxiosGet.mockResolvedValueOnce({
      data: [
        { id: 'c1', name: 'Acme Residence', user: { email: 'acme@example.com' }, properties: [{ id: 'p1' }, { id: 'p2' }] },
        { id: 'c2', name: 'Beta Villa', user: null, properties: [] },
      ],
    });

    wrapAll(<CustomerDirectory />);
    expect(screen.getByText(/Loading customers/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Acme Residence')).toBeInTheDocument());
    expect(screen.getByText(/acme@example.com/)).toBeInTheDocument();
    expect(screen.getByText(/2 Properties/)).toBeInTheDocument();
    expect(screen.getByText('Beta Villa')).toBeInTheDocument();
    expect(screen.getByText(/0 Properties/)).toBeInTheDocument();
  });

  it('JobBoard & useJobPage: rows, fallbacks, pagination next/previous, status filter, empty, error retry', async () => {
    mockFetchJobPage
      .mockResolvedValueOnce({
        items: [
          {
            id: 'j1',
            status: 'scheduled',
            customer: { name: 'Jane Smith' },
            property: { address: '42 Elm St' },
            scheduledStart: '2026-11-28T10:00:00Z',
          },
          {
            id: 'j2',
            status: 'draft',
            customer: null,
            property: null,
            scheduledStart: null,
          },
        ],
        hasMore: true,
        nextCursor: 'cur-2',
      })
      .mockResolvedValueOnce({
        items: [],
        hasMore: false,
        nextCursor: null,
      })
      .mockResolvedValueOnce({
        items: [],
        hasMore: false,
        nextCursor: null,
      })
      .mockRejectedValueOnce(new Error('Jobs API failed'))
      .mockResolvedValueOnce({
        items: [],
        hasMore: false,
        nextCursor: null,
      });

    wrapAll(<JobBoard />);
    await waitFor(() => expect(screen.getByText('Jane Smith')).toBeInTheDocument());
    expect(screen.getByText('42 Elm St')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('No Address')).toBeInTheDocument();
    expect(screen.getByText('Unscheduled')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Page 1 · 2 jobs');

    // Go to page 2 -> empty state
    fireEvent.click(screen.getByText('Next jobs'));
    await waitFor(() => expect(screen.getByText('No jobs found.')).toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Page 2 · 0 jobs');

    // Go back to page 1
    fireEvent.click(screen.getByText('Previous jobs'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Page 1'));

    // Change status filter -> triggers error state, then retry
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'completed' } });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Failed to load jobs/i));
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
