import { LogOut, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { GuestUsageBanner } from '@/components/GuestUsageBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { AccountView } from '@/entrypoints/sidepanel/views/AccountView';
import { HistoryView } from '@/entrypoints/sidepanel/views/HistoryView';
import { LoginView } from '@/entrypoints/sidepanel/views/LoginView';
import { RegisterView } from '@/entrypoints/sidepanel/views/RegisterView';
import { SettingsView } from '@/entrypoints/sidepanel/views/SettingsView';
import { TranslationView } from '@/entrypoints/sidepanel/views/TranslationView';
import { VerifyEmailView } from '@/entrypoints/sidepanel/views/VerifyEmailView';
import { APP_NAME } from '@/utils/constants';

type Tab = 'translate' | 'history' | 'settings' | 'account';
type GuestTab = 'translate' | 'auth';
type AuthView = 'login' | 'register';

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'translate', label: 'Translate' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
  { id: 'account', label: 'Account' }
];

function Shell({ actions, nav, children }: { actions?: ReactNode; nav?: ReactNode; children: ReactNode }) {
  return (
    <div className="panel-shell flex h-full flex-col text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background">
        <div className="flex h-14 items-center justify-between gap-3 pl-4 pr-2">
          <h1 className="truncate text-base font-semibold">{APP_NAME}</h1>
          <div className="flex items-center gap-1">
            {actions}
            <ThemeToggle />
          </div>
        </div>
        {nav}
      </header>
      <main className="scrollbar-thin flex-1 overflow-y-auto px-4 py-5">{children}</main>
    </div>
  );
}

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('translate');
  const [guestTab, setGuestTab] = useState<GuestTab>('translate');
  const [authView, setAuthView] = useState<AuthView>('login');
  const { authState, isLoading, error, login, register, resendVerification, checkVerificationStatus, logout } = useAuth();

  if (isLoading) {
    return (
      <Shell>
        <Skeleton className="h-12 w-full rounded-full" />
        <Skeleton className="mt-4 h-40 w-full" />
      </Shell>
    );
  }

  if (authState.isAuthenticated && authState.user && !authState.user.emailVerified) {
    return (
      <Shell>
        <VerifyEmailView
          email={authState.user.email}
          onResend={resendVerification}
          onCheckStatus={checkVerificationStatus}
          onLogout={() => void logout()}
        />
      </Shell>
    );
  }

  if (!authState.isAuthenticated) {
    const onAuth = guestTab === 'auth';
    return (
      <Shell
        actions={onAuth ? (
          <Button aria-label="Close sign in" className="h-10 w-10 px-0" onClick={() => setGuestTab('translate')} variant="ghost">
            <X className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </Button>
        ) : (
          <Button className="min-h-9 px-3.5 py-1.5" onClick={() => setGuestTab('auth')} variant="secondary">
            Log in
          </Button>
        )}
      >
        {!onAuth ? (
          <>
            <GuestUsageBanner onSignIn={() => setGuestTab('auth')} />
            <TranslationView />
          </>
        ) : authView === 'login' ? (
          <LoginView
            error={error}
            isLoading={isLoading}
            onLogin={login}
            onSwitchToRegister={() => setAuthView('register')}
          />
        ) : (
          <RegisterView
            error={error}
            isLoading={isLoading}
            onRegister={register}
            onSwitchToLogin={() => setAuthView('login')}
          />
        )}
      </Shell>
    );
  }

  return (
    <Shell
      actions={(
        <Button aria-label="Sign out" className="h-10 w-10 px-0" onClick={() => void logout()} title="Sign out" variant="ghost">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </Button>
      )}
      nav={(
        <nav aria-label="Sections" className="flex gap-5 px-4" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                aria-selected={active}
                className={`relative -mb-px h-11 text-sm transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${active ? 'font-semibold text-foreground after:bg-foreground' : 'font-medium text-muted-foreground hover:text-foreground after:bg-transparent hover:after:bg-border'}`}
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                role="tab"
                type="button"
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      )}
    >
      {activeTab === 'translate' ? <TranslationView /> : null}
      {activeTab === 'history' ? <HistoryView /> : null}
      {activeTab === 'settings' ? <SettingsView /> : null}
      {activeTab === 'account' ? <AccountView /> : null}
    </Shell>
  );
}
