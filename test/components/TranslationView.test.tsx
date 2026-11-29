import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    state: {
      status: 'idle',
      imagePreview: null,
      result: null,
      error: null,
      partialResult: null,
      lastUpdatedAt: 0,
    },
    triggerCapture: vi.fn(),
    retryHistory: vi.fn(),
  }),
}));

import { TranslationView } from '@/entrypoints/sidepanel/views/TranslationView';

describe('TranslationView', () => {
  it('shows shortcut and feature guidance', () => {
    render(<TranslationView />);

    expect(screen.getByText('Shortcuts and modes')).toBeInTheDocument();
    expect(screen.getByText('Command+Shift+Y / Ctrl+Shift+Y')).toBeInTheDocument();
    expect(screen.getByText('Command+Shift+L / Ctrl+Shift+L')).toBeInTheDocument();
    expect(screen.getByText('Quick guide')).toBeInTheDocument();
    expect(screen.getByText(/open the History tab to revisit saved translations/i)).toBeInTheDocument();
  });
});