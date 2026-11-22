import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PropertyPhotoTimeline from './PropertyPhotoTimeline';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('PropertyPhotoTimeline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders property photos fetched from API', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: [
        {
          id: 'ph-1',
          url: '/uploads/photos/fence.jpg',
          caption: 'Backyard perimeter',
          uploaded_at: '2026-11-20T12:00:00Z',
        },
      ],
    } as any);

    render(<PropertyPhotoTimeline propertyId="prop-1" address="123 Elm St" />);

    await waitFor(() => {
      expect(screen.getByText('Photos - 123 Elm St')).toBeInTheDocument();
      expect(screen.getByText('Backyard perimeter')).toBeInTheDocument();
      expect(screen.getByAltText('Backyard perimeter')).toHaveAttribute('src', '/uploads/photos/fence.jpg');
    });
  });
});
