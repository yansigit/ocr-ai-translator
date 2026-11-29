import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import LandingPage from '@/pages/LandingPage';
import PrivacyPage from '@/pages/PrivacyPage';

function renderApp(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Routing', () => {
  it('renders landing page at /', () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { level: 1, name: /translate text inside/i }),
    ).toBeInTheDocument();
  });

  it('renders privacy page at /privacy', () => {
    renderApp('/privacy');
    expect(
      screen.getByRole('heading', { level: 1, name: /privacy policy/i }),
    ).toBeInTheDocument();
  });

  it('does not render privacy content on landing page', () => {
    renderApp('/');
    expect(
      screen.queryByRole('heading', { level: 1, name: /privacy policy/i }),
    ).not.toBeInTheDocument();
  });

  it('does not render landing hero on privacy page', () => {
    renderApp('/privacy');
    expect(
      screen.queryByRole('heading', { level: 1, name: /translate text inside/i }),
    ).not.toBeInTheDocument();
  });
});
