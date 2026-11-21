import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ActivityFeed } from './ActivityFeed';

describe('ActivityFeed', () => {
  it('renders the activity and audit trail entries', async () => {
    render(<ActivityFeed entityId="cust-999" />);

    await waitFor(() => {
      expect(screen.getByText('Activity & Audit Trail')).toBeInTheDocument();
      expect(screen.getByText('DISPATCHER')).toBeInTheDocument();
      expect(screen.getByText('Customer')).toBeInTheDocument();
      expect(screen.getByText('SYSTEM')).toBeInTheDocument();
    });
  });
});
