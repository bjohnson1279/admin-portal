import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AgreementGenerator } from './AgreementGenerator';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('AgreementGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits agreement draft form and displays success message', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'agr-1' } } as any);

    const { container } = render(<AgreementGenerator />);
    expect(screen.getByText('Generate Agreement Draft')).toBeInTheDocument();

    fireEvent.change(container.querySelector('input[name="customerId"]')!, { target: { value: 'c-1' } });
    fireEvent.change(container.querySelector('input[name="propertyId"]')!, { target: { value: 'p-1' } });
    fireEvent.change(container.querySelector('select[name="cadence"]')!, { target: { value: 'monthly' } });
    fireEvent.change(container.querySelector('input[name="amount"]')!, { target: { value: '149' } });
    fireEvent.change(container.querySelector('input[name="startDate"]')!, { target: { value: '2026-12-01' } });

    fireEvent.click(screen.getByRole('button', { name: /Generate Agreement/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/api/v1/agreements', {
        customerId: 'c-1',
        propertyId: 'p-1',
        cadence: 'monthly',
        amount: 149,
        startDate: '2026-12-01',
      });
      expect(screen.getByText('Agreement draft generated successfully!')).toBeInTheDocument();
    });
  });
});
