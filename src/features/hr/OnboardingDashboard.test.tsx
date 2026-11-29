import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OnboardingDashboard from './OnboardingDashboard';
import { apiFetch } from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('OnboardingDashboard', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('loads staff & onboarding tasks, validates file selection, and uploads documents', async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 'u-1', email: 'john@pestco.com', role: 'TECHNICIAN' },
          { id: 'u-2', email: 'sara@pestco.com', role: 'MANAGER' },
        ],
      } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          tasks: [
            {
              id: 't-1',
              status: 'pending',
              checklist: { title: "Upload Driver's License" },
              documents: [],
            },
          ],
        }),
      } as any)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) } as any)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          tasks: [
            {
              id: 't-1',
              status: 'completed',
              checklist: { title: "Upload Driver's License" },
              documents: [{ id: 'doc-1', documentType: 'drivers_license' }],
            },
          ],
        }),
      } as any);

    render(<OnboardingDashboard />);

    expect(screen.getByText('Onboarding Dashboard')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("Upload Driver's License").length).toBeGreaterThanOrEqual(1));

    // Upload without selecting file -> validation alert
    fireEvent.click(screen.getByRole('button', { name: /Upload Document/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/choose a document file/i);

    // Select task & file and upload
    fireEvent.change(screen.getByLabelText('Onboarding Task'), { target: { value: 't-1' } });
    const fileInput = screen.getByLabelText('Document File') as HTMLInputElement;
    const mockFile = new File(['pdf-bytes'], 'license.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Upload Document/i }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        '/api/v1/hr/onboarding/upload',
        expect.objectContaining({ method: 'POST', body: expect.any(FormData) })
      );
      expect(screen.getByRole('status')).toHaveTextContent('Document uploaded successfully.');
      expect(screen.getByText('completed')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'drivers_license' })).toHaveAttribute(
        'href',
        '/api/v1/hr/documents/doc-1/download'
      );
    });
  });

  it('handles staff load failure cleanly', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ ok: false, status: 500 } as any);
    render(<OnboardingDashboard />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Failed to load staff directory/i));
  });
});
