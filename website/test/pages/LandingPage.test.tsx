import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import LandingPage from '@/pages/LandingPage';

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe('LandingPage', () => {
  it('renders the hero section', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', { level: 1, name: /translate text inside/i }),
    ).toBeInTheDocument();
  });

  it('renders the features section', () => {
    const { container } = renderLanding();
    expect(container.querySelector('#features')).toBeInTheDocument();
  });

  it('renders the how-it-works section', () => {
    const { container } = renderLanding();
    expect(container.querySelector('#how-it-works')).toBeInTheDocument();
  });

  it('renders the audience section', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', { level: 2, name: /built for everyday/i }),
    ).toBeInTheDocument();
  });

  it('renders the trust section', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', { level: 2, name: /privacy and control/i }),
    ).toBeInTheDocument();
  });
});
