import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Header from '@/components/Header';
import { SITE_NAME } from '@/constants';

function renderHeader() {
  return render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>,
  );
}

describe('Header', () => {
  it('renders the brand name', () => {
    renderHeader();
    expect(screen.getByText(SITE_NAME)).toBeInTheDocument();
  });

  it('renders navigation links', () => {
    renderHeader();
    // Desktop + mobile nav both render these links
    expect(screen.getAllByText('Features').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('How It Works').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Privacy').length).toBeGreaterThanOrEqual(1);
  });

  it('renders install CTA linking to Chrome Web Store', () => {
    renderHeader();
    const ctas = screen.getAllByRole('link', { name: /install extension/i });
    expect(ctas.length).toBeGreaterThanOrEqual(1);
    expect(ctas[0]).toHaveAttribute('href', expect.stringContaining('chromewebstore'));
  });

  it('has a mobile menu toggle button', () => {
    renderHeader();
    expect(screen.getByLabelText('Toggle menu')).toBeInTheDocument();
  });
});
