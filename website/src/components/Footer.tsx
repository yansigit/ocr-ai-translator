import { Link } from 'react-router';
import { CHROME_WEB_STORE_URL, SITE_NAME } from '@/constants';

export default function Footer() {
  return (
    <footer className="border-t border-amber-100 bg-warm-50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <p className="text-sm text-warm-400">
            &copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link
              to="/privacy"
              className="text-sm text-warm-400 hover:text-amber-600 transition-colors"
            >
              Privacy Policy
            </Link>
            <a
              href={CHROME_WEB_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-warm-400 hover:text-amber-600 transition-colors"
            >
              Chrome Web Store
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
