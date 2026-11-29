import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { openCheckout, openPortal } = vi.hoisted(() => ({
  openCheckout: vi.fn(),
  openPortal: vi.fn(),
}));

vi.mock('@/hooks/useUser', () => ({
  useUser: () => ({
    profile: {
      id: 'user-1',
      email: 'user@example.com',
      name: 'Example User',
      role: 'user' as const,
      createdAt: 1_710_000_000,
      plan: {
        id: 'free',
        name: 'Free',
        translationsPerDay: 20,
        translationsPerMonth: 500,
        maxImageSizeBytes: 5_242_880,
        allowedModels: null,
        historySync: false,
        priorityQueue: false,
        customProviders: false,
      },
      usage: {
        daily: 3,
        dailyLimit: 20,
        monthly: 12,
        monthlyLimit: 500,
      },
    },
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useBilling', () => ({
  useBilling: () => ({
    openCheckout,
    openPortal,
    isLoading: false,
  }),
}));

import { AccountView } from '@/entrypoints/sidepanel/views/AccountView';

describe('AccountView', () => {
  beforeEach(() => {
    openCheckout.mockReset();
    openPortal.mockReset();
  });

  it('renders account details without exposing API key management', () => {
    render(<AccountView />);

    expect(screen.getByText('Example User')).toBeInTheDocument();
    expect(screen.getByText('Plan & Billing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upgrade to pro/i })).toBeInTheDocument();
    expect(screen.queryByText('API Keys')).not.toBeInTheDocument();
    expect(screen.queryByText(/programmatic access to the translation api/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create/i })).not.toBeInTheDocument();
  });
});