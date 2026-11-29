import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import PrivacyPage from '@/pages/PrivacyPage';

function renderPrivacy() {
  return render(
    <MemoryRouter>
      <PrivacyPage />
    </MemoryRouter>,
  );
}

describe('PrivacyPage', () => {
  it('renders the Privacy Policy heading', () => {
    renderPrivacy();
    expect(
      screen.getByRole('heading', { level: 1, name: /privacy policy/i }),
    ).toBeInTheDocument();
  });

  it('shows the last updated date', () => {
    renderPrivacy();
    expect(screen.getByText(/^Last updated: /i)).toBeInTheDocument();
  });

  it('contains all required policy sections', () => {
    renderPrivacy();
    const requiredSections = [
      'Introduction',
      'Information We Collect',
      'How We Use Your Information',
      'Data Storage',
      'Third-Party Services',
      'Data Sharing',
      'Data Retention',
      'Your Rights',
      'Security',
      "Children's Privacy",
      'Changes to This Policy',
      'Contact Information',
    ];
    for (const section of requiredSections) {
      expect(screen.getByRole('heading', { name: new RegExp(section, 'i') })).toBeInTheDocument();
    }
  });

  it('contains the contact email', () => {
    renderPrivacy();
    const emailLinks = screen.getAllByRole('link', { name: /donotreply@kimchigoose\.com/i });
    expect(emailLinks.length).toBeGreaterThan(0);
  });
});
