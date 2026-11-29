import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SITE_NAME } from '@/constants';

const STATUSES = {
  success: {
    icon: (
      <svg className="h-16 w-16 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: 'Email verified!',
    description: 'Your email has been verified successfully. You can now use all translation features in the extension.',
    type: 'success' as const,
  },
  already: {
    icon: (
      <svg className="h-16 w-16 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: 'Already verified',
    description: 'Your email is already verified. You can close this page and continue using the extension.',
    type: 'success' as const,
  },
  expired: {
    icon: (
      <svg className="h-16 w-16 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: 'Link expired',
    description: 'This verification link has expired. Please open the extension and request a new verification email.',
    type: 'error' as const,
  },
  invalid: {
    icon: (
      <svg className="h-16 w-16 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
    ),
    title: 'Invalid link',
    description: 'This verification link is invalid. Please open the extension and request a new verification email.',
    type: 'error' as const,
  },
  error: {
    icon: (
      <svg className="h-16 w-16 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
    ),
    title: 'Something went wrong',
    description: 'We could not verify your email. Please try again from the extension.',
    type: 'error' as const,
  },
};

export default function VerifiedPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<keyof typeof STATUSES | null>(null);

  useEffect(() => {
    const s = searchParams.get('status');
    if (s && s in STATUSES) {
      setStatus(s as keyof typeof STATUSES);
    } else {
      setStatus('error');
    }
  }, [searchParams]);

  if (!status) return null;

  const info = STATUSES[status];

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-24">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-warm-100">
          {info.icon}
        </div>

        <h1 className="text-2xl font-bold text-warm-800 sm:text-3xl">
          {info.title}
        </h1>

        <p className="mt-4 text-warm-500 leading-relaxed">
          {info.description}
        </p>

        <div className="mt-8 flex flex-col items-center gap-3">
          {info.type === 'success' && (
            <p className="text-sm text-warm-400">
              The extension will update automatically within a few seconds.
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
