import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import OnboardingDashboard from './OnboardingDashboard';

describe('OnboardingDashboard', () => {
  it('renders onboarding document upload section and pending employee tasks', () => {
    render(<OnboardingDashboard />);

    expect(screen.getByText('Onboarding Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Pending Document Uploads')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload Document/i })).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText("Upload Driver's License")).toBeInTheDocument();
  });
});
