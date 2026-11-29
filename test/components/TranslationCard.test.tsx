import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TranslationCard } from '@/components/TranslationCard';

describe('TranslationCard', () => {
  it('renders translation content and copies the translated text', async () => {
    render(
      <TranslationCard
        result={{
          originalText: 'こんにちは',
          translatedText: 'Hello',
          sourceLanguage: 'ja',
          targetLanguage: 'en',
          confidence: 0.95,
          segments: []
        }}
      />,
    );

    expect(screen.getByText('こんにちは')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /copy translation/i }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Hello');
  });
});