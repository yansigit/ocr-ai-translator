import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import FeaturesSection from '@/components/FeaturesSection';

function renderFeatures() {
  return render(
    <MemoryRouter>
      <FeaturesSection />
    </MemoryRouter>,
  );
}

describe('FeaturesSection', () => {
  it('has the features id for anchor linking', () => {
    const { container } = renderFeatures();
    expect(container.querySelector('#features')).toBeInTheDocument();
  });

  it('renders all 6 feature cards', () => {
    renderFeatures();
    const titles = [
      'Region-First Workflow',
      'OCR Text Extraction',
      '32 Target Languages',
      'Inline Overlay Mode',
      'Side Panel Mode',
      'Keyboard Shortcuts',
    ];
    for (const title of titles) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
  });

  it('renders the section heading', () => {
    renderFeatures();
    expect(
      screen.getByRole('heading', { level: 2, name: /everything you need/i }),
    ).toBeInTheDocument();
  });
});
