import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ReportBuilder from './ReportBuilder';
import { apiFetch } from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('ReportBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
  });

  it('allows selecting report type and format and downloads the exported report', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      blob: async () => new Blob(['col1,col2\n1,2'], { type: 'text/csv' }),
    } as any);

    render(<ReportBuilder />);

    expect(screen.getByText('Report Builder')).toBeInTheDocument();
    fireEvent.click(screen.getByText('chemicals'));
    fireEvent.click(screen.getByLabelText(/PDF \(Document\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Download Report/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/v1/analytics/reports/export?type=chemicals&format=pdf',
        expect.any(Object)
      );
    });
  });
});
