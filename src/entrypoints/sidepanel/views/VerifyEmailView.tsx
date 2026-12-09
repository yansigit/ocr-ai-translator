import { Mail, RefreshCw, LogOut, CheckCircle } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { CardDescription, CardTitle } from '@/components/ui/card';

interface VerifyEmailViewProps {
  email: string;
  onResend: () => Promise<void>;
  onCheckStatus: () => Promise<boolean>;
  onLogout: () => void;
}

export function VerifyEmailView({ email, onResend, onCheckStatus, onLogout }: VerifyEmailViewProps) {
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onCheckStatusRef = useRef(onCheckStatus);
  onCheckStatusRef.current = onCheckStatus;

  // Auto-poll every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      void onCheckStatusRef.current();
    }, 10_000);

    return () => clearInterval(interval);
  }, []);

  const handleResend = async () => {
    setResending(true);
    setError(null);
    setSent(false);
    try {
      await onResend();
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend email');
    } finally {
      setResending(false);
    }
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    setError(null);
    try {
      const verified = await onCheckStatus();
      if (!verified) {
        setError('Email not yet verified. Please check your inbox.');
      }
    } catch {
      setError('Could not check verification status. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="animate-rise py-6">
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Mail className="h-6 w-6 text-foreground" strokeWidth={1.75} />
        </div>
        <CardTitle className="text-[22px] leading-[26px] tracking-[-0.02em]">Check your email</CardTitle>
        <CardDescription className="text-sm leading-relaxed">
          We sent a verification link to <strong className="text-foreground">{email}</strong>.
          Please verify your email to start using translation features.
        </CardDescription>

        {sent ? (
          <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
            Verification email sent!
          </p>
        ) : null}

        {error ? (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        ) : null}

        <Button
          className="w-full"
          variant="secondary"
          disabled={checking}
          onClick={() => void handleCheckStatus()}
        >
          <CheckCircle className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Checking...' : "I've verified my email"}
        </Button>

        <Button
          className="w-full"
          disabled={resending}
          onClick={() => void handleResend()}
        >
          <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
          {resending ? 'Sending...' : 'Resend verification email'}
        </Button>

        <button
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          onClick={onLogout}
          type="button"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );
}
