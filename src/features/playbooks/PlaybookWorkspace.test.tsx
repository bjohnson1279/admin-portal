import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import PlaybookWorkspace from './PlaybookWorkspace';
import { playbookApi } from './playbookApi';

vi.mock('./playbookApi', () => ({
  playbookApi: vi.fn(),
  playbookToken: () => 'test-token',
  PlaybookError: class extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

const api = vi.mocked(playbookApi);

const sampleRun = {
  id: 'run-1',
  job_id: 'job-1',
  property_id: 'prop-1',
  property_address: '100 Oak Ave',
  customer_name: 'Client',
  checklist_version_id: 'tpl-1',
  checklist_title: 'Quarterly Exterior',
  state: 'pending_ack' as const,
  version: 1,
  brief_snapshot: {
    access_instructions: 'Use side gate',
    known_hazards: 'Steep steps',
    pets_notes: 'Friendly dog',
  },
  checklist_snapshot: [
    { id: 'inspect_eaves', label: 'Sweep eaves', required: true },
  ],
  responses: {},
  exceptions: {},
  observations: '',
  follow_up_flagged: false,
  events: [],
};

let runs: (typeof sampleRun)[] = [];

beforeEach(() => {
  runs = [];
  api.mockReset();
  api.mockImplementation(async (path, body) => {
    if (path === '/settings') return { enabled: true, role: 'MANAGER' } as never;
    if (path === '/options')
      return {
        properties: [{ id: 'prop-1', address: '100 Oak Ave', customer_name: 'Client' }],
        templates: [{ id: 'tpl-1', template_key: 'quarterly', title: 'Quarterly Exterior', version: 1 }],
        jobs: [],
      } as never;
    if (path.startsWith('/completion-check')) return { ready: true, blocking_reasons: [] } as never;
    if (path.startsWith('/?')) return { items: runs } as never;
    if (path.endsWith('/acknowledge')) return { ...sampleRun, state: 'in_progress', version: 2 } as never;
    if (path.endsWith('/submit')) return { ...sampleRun, state: 'submitted', version: 3 } as never;
    if (path.endsWith('/review')) return { ...sampleRun, state: 'reviewed', version: 4 } as never;
    if (body) return sampleRun as never;
    return sampleRun as never;
  });
});

afterEach(cleanup);

it('saves a standing property service brief in staff mode', async () => {
  render(<PlaybookWorkspace mode="staff" />);
  await screen.findByText(/No active playbook runs/);
  await waitFor(() => expect(screen.getByRole('option', { name: 'Client — 100 Oak Ave' })).toBeTruthy());
  fireEvent.change(screen.getByLabelText('Property'), { target: { value: 'prop-1' } });
  fireEvent.change(screen.getByLabelText(/Access instructions/), { target: { value: 'Ring bell at side gate' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save property brief' }));

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/briefs',
      expect.objectContaining({
        property_id: 'prop-1',
        access_instructions: 'Ring bell at side gate',
      })
    )
  );
});

it('guides technician from brief acknowledgement to checklist submission and staff review', async () => {
  runs = [sampleRun];
  render(<PlaybookWorkspace mode="staff" />);
  fireEvent.click(await screen.findByRole('button', { name: /100 Oak Ave/ }));
  await screen.findByText(/Access: Use side gate/);

  fireEvent.click(screen.getByRole('button', { name: 'Acknowledge property brief' }));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/run-1/acknowledge', { id: 'run-1', version: 1 }));

  fireEvent.change(await screen.findByLabelText('Response for Sweep eaves'), {
    target: { value: 'Completed eave treatment' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit checklist' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/run-1/submit',
      expect.objectContaining({
        id: 'run-1',
        responses: { inspect_eaves: 'Completed eave treatment' },
      })
    )
  );

  fireEvent.change(await screen.findByLabelText(/Review notes/), {
    target: { value: 'Verified completion' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Complete review' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/run-1/review',
      expect.objectContaining({
        id: 'run-1',
        review_notes: 'Verified completion',
      })
    )
  );
});

it('assigns and retires checklist templates and checks the completion gate', async () => {
  runs = [sampleRun];
  render(<PlaybookWorkspace mode="staff" />);
  await waitFor(() => expect(screen.getByRole('option', { name: 'Quarterly Exterior (v1)' })).toBeTruthy());
  fireEvent.change(screen.getByLabelText('Property'), { target: { value: 'prop-1' } });
  fireEvent.change(screen.getByLabelText('Checklist template'), { target: { value: 'tpl-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Assign template' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/assignments', { property_id: 'prop-1', checklist_version_id: 'tpl-1' })
  );

  fireEvent.click(screen.getByRole('button', { name: 'Retire template' }));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/templates/retire', { checklist_version_id: 'tpl-1' }));

  fireEvent.click(await screen.findByRole('button', { name: /100 Oak Ave/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Check completion gate' }));
  await screen.findByText(/Completion gate: Ready for job completion/);
});
