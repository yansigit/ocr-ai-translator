import { Link } from 'react-router';

const points = [
  {
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0110 0v4" />
      </svg>
    ),
    text: 'Translation history stored locally in your browser profile',
  },
  {
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
      </svg>
    ),
    text: 'Clear saved history at any time from settings',
  },
  {
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
    text: 'Only captures the region you explicitly select',
  },
  {
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    text: 'Optional offline OCR fallback when the network is unreliable',
  },
];

export default function TrustSection() {
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-warm-800 sm:text-4xl">
            Privacy and control
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-warm-600">
            Your data stays yours. We designed Kimchigoose with privacy in mind.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {points.map((point) => (
            <div
              key={point.text}
              className="flex items-start gap-3 rounded-lg bg-warm-50 p-4"
            >
              <div className="mt-0.5 text-amber-600">{point.icon}</div>
              <p className="text-sm leading-relaxed text-warm-600">
                {point.text}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            to="/privacy"
            className="text-sm font-medium text-amber-600 hover:text-amber-700 transition-colors"
          >
            Read our full Privacy Policy &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
