import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import HeroSection from '@/components/HeroSection';

function renderHero() {
  return render(
    <MemoryRouter>
      <HeroSection />
    </MemoryRouter>,
  );
}

describe('HeroSection', () => {
  it('renders the headline', () => {
    renderHero();
    expect(
      screen.getByRole('heading', { level: 1, name: /translate text inside/i }),
    ).toBeInTheDocument();
  });

  it('renders the subheadline', () => {
    renderHero();
    expect(screen.getByText(/select a region, extract text/i)).toBeInTheDocument();
  });

  it('renders the install CTA button', () => {
    renderHero();
    const cta = screen.getByRole('link', { name: /install free for chrome/i });
    expect(cta).toBeInTheDocument();
    expect(cta).toHaveAttribute('href', expect.stringContaining('chromewebstore'));
  });

  it('renders the extension icon', () => {
    renderHero();
    expect(
      screen.getByAltText('Kimchigoose AI Translator icon'),
    ).toBeInTheDocument();
  });
});
