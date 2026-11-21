import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PestRiskCard from './PestRiskCard';
import apiClient from '../../auth/apiClient';

vi.mock('../../auth/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('PestRiskCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders pest risk prediction data from API', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        propertyId: 'prop-1',
        address: '100 Oak St',
        lat: 34.05,
        lng: -118.24,
        overallRiskScore: 86,
        riskLevel: 'CRITICAL',
        primaryTargetPest: 'Subterranean Termites',
        resurgenceProbability: 81.5,
        daysToProjectedResurgence: 7,
        weatherRiskFactor: 1.35,
        chemicalDecayFactor: 1.55,
        seasonalVector: 'SUMMER_PEAK',
        recommendedTreatment: 'Immediate perimeter re-application',
        upsellRecommendation: 'Annual Termite Bait Station Monitoring',
        factors: {
          daysSinceLastTreatment: 82,
          lastChemicalUsed: 'Termidor SC',
          weatherConditionSummary: 'Hot and humid',
          propertyVulnerability: 'Elevated moisture',
        },
      },
    } as any);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PestRiskCard propertyId="prop-1" address="100 Oak St" />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Subterranean Termites')).toBeInTheDocument();
      expect(screen.getByText(/CRITICAL/i)).toBeInTheDocument();
      expect(screen.getByText(/Immediate perimeter re-application/i)).toBeInTheDocument();
    });
  });
});
