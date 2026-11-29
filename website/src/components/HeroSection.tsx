import { CHROME_WEB_STORE_URL } from '@/constants';
import CtaButton from './CtaButton';

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-amber-50 to-warm-50" />

      <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28 lg:py-36">
        {/* Badge */}
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-medium text-amber-700">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M8 1l2.1 4.2L15 6l-3.5 3.4.8 4.8L8 12l-4.3 2.2.8-4.8L1 6l4.9-.8L8 1z"
              fill="currentColor"
            />
          </svg>
          Free for Chrome
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-warm-800 sm:text-5xl lg:text-6xl">
          Translate Text Inside{' '}
          <span className="bg-gradient-to-r from-amber-500 to-amber-600 bg-clip-text text-transparent">
            Any Image
          </span>{' '}
          on the Web
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-warm-600 sm:text-xl">
          Select a region, extract text with OCR, and get instant translations
          &mdash; right on the page or in the side panel. Works with
          screenshots, scanned docs, comics, charts, and more.
        </p>

        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <CtaButton href={CHROME_WEB_STORE_URL} className="text-lg px-8 py-4">
            Install Free for Chrome
          </CtaButton>
          <p className="text-sm text-warm-400">
            No account required to start &middot; Free guest translations included
          </p>
        </div>

        {/* Extension icon */}
        <div className="mt-16 flex justify-center">
          <div className="rounded-2xl bg-white p-4 shadow-xl shadow-amber-500/10 ring-1 ring-amber-100">
            <img
              src="/icon-128.png"
              alt="Kimchigoose AI Translator icon"
              width={96}
              height={96}
              className="rounded-xl"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
