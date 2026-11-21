import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from '../../auth/apiClient';
import NpsDashboard from './NpsDashboard';

vi.mock('../../auth/apiClient', () => ({
  default: { get: vi.fn() },
}));

describe('NpsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches and renders NPS metrics, technician rankings, and feedback', async () => {
    (axios.get as any).mockResolvedValueOnce({
      data: {
        npsScore: 65,
        avgScore: 8.9,
        total: 40,
        promoters: 30,
        passives: 6,
        detractors: 4,
        technicianScores: [
          { technicianId: 't1', name: 'Elena Rostova', avgScore: 9.6, count: 12 },
        ],
        recentFeedback: [
          {
            score: 10,
            comments: 'Fast and courteous!',
            customerName: 'Sam Lee',
            technicianName: 'Elena Rostova',
            respondedAt: '2026-11-18T15:00:00Z',
          },
        ],
      },
    });

    render(<NpsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('NPS & Customer Satisfaction')).toBeInTheDocument();
      expect(screen.getByText('65')).toBeInTheDocument();
      expect(screen.getByText('Elena Rostova')).toBeInTheDocument();
      expect(screen.getByText('"Fast and courteous!"')).toBeInTheDocument();
    });
  });
});
