import { UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface RegisterViewProps {
  onRegister: (email: string, password: string, name?: string) => Promise<void>;
  onSwitchToLogin: () => void;
  isLoading: boolean;
  error: string | null;
}

export function RegisterView({ onRegister, onSwitchToLogin, isLoading, error }: RegisterViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void onRegister(email, password, name || undefined);
  };

  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center px-4">
      <Card className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <CardTitle className="text-xl">Create account</CardTitle>
          <CardDescription>Sign up to start translating</CardDescription>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <label className="space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Name (optional)</span>
            <Input
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="space-y-1.5 text-sm">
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
          <label className="space-y-1.5 text-sm">
            <span className="block font-medium text-foreground">Password</span>
            <Input
              autoComplete="new-password"
              minLength={8}
              placeholder="At least 8 characters"
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          ) : null}

          <Button className="w-full" disabled={isLoading} type="submit">
            <UserPlus className="h-4 w-4" />
            {isLoading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <button
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            onClick={onSwitchToLogin}
            type="button"
          >
            Sign in
          </button>
        </p>
      </Card>
    </div>
  );
}
