import { LogIn } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onSwitchToRegister: () => void;
  isLoading: boolean;
  error: string | null;
}

export function LoginView({ onLogin, onSwitchToRegister, isLoading, error }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void onLogin(email, password);
  };

  return (
    <div className="animate-rise">
      <div className="space-y-6">
        <div>
          <CardTitle className="text-[22px] leading-[26px] tracking-[-0.02em]">Log in</CardTitle>
          <CardDescription>Log in to keep translating.</CardDescription>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="block space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Email</span>
            <Input
              autoComplete="email"
              placeholder="you@example.com"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Password</span>
            <Input
              autoComplete="current-password"
              minLength={8}
              placeholder="••••••••"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error ? (
            <p className="rounded-lg bg-destructive/8 px-3 py-2 text-sm text-destructive">{error}</p>
          ) : null}

          <Button className="min-h-12 w-full text-base" disabled={isLoading} type="submit">
            <LogIn className="h-4 w-4" />
            {isLoading ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{' '}
          <button
            className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
            onClick={onSwitchToRegister}
            type="button"
          >
            Create one
          </button>
        </p>
      </div>
    </div>
  );
}
