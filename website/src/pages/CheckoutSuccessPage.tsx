import { Link, useSearchParams } from 'react-router';
import { SITE_NAME } from '@/constants';

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const hasSession = !!searchParams.get('session_id');

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-24">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-warm-100">
          {hasSession ? (
            <svg className="h-16 w-16 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ) : (
            <svg className="h-16 w-16 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
            </svg>
          )}
        </div>

        <h1 className="text-2xl font-bold text-warm-800 sm:text-3xl">
          {hasSession ? 'Subscription activated!' : 'Checkout'}
        </h1>

        <p className="mt-4 text-warm-500 leading-relaxed">
          {hasSession
            ? 'Thank you for subscribing! Your plan has been upgraded and the extension will update automatically within a few seconds.'
            : 'It looks like you arrived here without completing a checkout. If you believe this is an error, please try again from the extension.'}
        </p>

        <div className="mt-8 flex flex-col items-center gap-3">
          {hasSession && (
            <p className="text-sm text-warm-400">
              You can close this tab and return to the extension.
            </p>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600"
          >
            Back to {SITE_NAME}
          </Link>
        </div>
      </div>
    </div>
  );
}
