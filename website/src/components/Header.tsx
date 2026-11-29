import { useState } from 'react';
import { Link } from 'react-router';
import { CHROME_WEB_STORE_URL, SITE_NAME } from '@/constants';
import CtaButton from './CtaButton';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-warm-50/90 backdrop-blur-md border-b border-amber-100">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6"
      >
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/icon-128.png" alt="" width={32} height={32} />
          <span className="text-lg font-bold text-warm-800">{SITE_NAME}</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-6 md:flex">
          <a
            href="/#features"
            className="text-sm font-medium text-warm-600 hover:text-amber-600 transition-colors"
          >
            Features
          </a>
          <a
            href="/#how-it-works"
            className="text-sm font-medium text-warm-600 hover:text-amber-600 transition-colors"
          >
            How It Works
          </a>
          <Link
            to="/privacy"
            className="text-sm font-medium text-warm-600 hover:text-amber-600 transition-colors"
          >
            Privacy
          </Link>
          <CtaButton href={CHROME_WEB_STORE_URL} className="text-sm px-4 py-2">
            Install Extension
          </CtaButton>
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="md:hidden p-2 text-warm-600"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {menuOpen ? (
              <path d="M18 6L6 18M6 6l12 12" />
            ) : (
              <path d="M3 12h18M3 6h18M3 18h18" />
            )}
          </svg>
        </button>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-amber-100 px-4 pb-4 md:hidden">
          <div className="flex flex-col gap-3 pt-3">
            <a
              href="/#features"
              className="text-sm font-medium text-warm-600 hover:text-amber-600"
              onClick={() => setMenuOpen(false)}
            >
              Features
            </a>
            <a
              href="/#how-it-works"
              className="text-sm font-medium text-warm-600 hover:text-amber-600"
              onClick={() => setMenuOpen(false)}
            >
              How It Works
            </a>
            <Link
              to="/privacy"
              className="text-sm font-medium text-warm-600 hover:text-amber-600"
              onClick={() => setMenuOpen(false)}
            >
              Privacy
            </Link>
            <CtaButton href={CHROME_WEB_STORE_URL} className="text-sm mt-1">
              Install Extension
            </CtaButton>
          </div>
        </div>
      )}
    </header>
  );
}
