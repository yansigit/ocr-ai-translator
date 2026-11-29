import { History, LogIn, LogOut, ScanText, Settings, User } from 'lucide-react';
import { useState } from 'react';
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

const tabs: Array<{ id: Tab; label: string; icon: typeof ScanText }> = [
  { id: 'translate', label: 'Translate', icon: ScanText },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'account', label: 'Account', icon: User }
];

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('translate');
  const [guestTab, setGuestTab] = useState<GuestTab>('translate');
  const [authView, setAuthView] = useState<AuthView>('login');
  const { authState, isLoading, error, login, register, resendVerification, checkVerificationStatus, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="panel-shell flex h-full flex-col text-foreground">
        <header className="sticky top-0 z-10 border-b border-border/70 bg-background/75 px-4 py-4 backdrop-blur-md">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-4 h-10 w-full rounded-[24px]" />
        </header>
      </div>
    );
  }

  if (authState.isAuthenticated && authState.user && !authState.user.emailVerified) {
    return (
      <div className="panel-shell flex h-full flex-col text-foreground">
        <header className="sticky top-0 z-10 border-b border-border/70 bg-background/75 px-4 py-4 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Chrome Extension</p>
              <h1 className="font-display text-xl font-bold gradient-text">{APP_NAME}</h1>
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className="scrollbar-thin flex-1 overflow-y-auto px-4 py-4">
          <VerifyEmailView
            email={authState.user.email}
            onResend={resendVerification}
            onCheckStatus={checkVerificationStatus}
            onLogout={() => void logout()}
          />
        </main>
      </div>
    );
  }

  if (!authState.isAuthenticated) {
    return (
      <div className="panel-shell flex h-full flex-col text-foreground">
        <header className="sticky top-0 z-10 border-b border-border/70 bg-background/75 px-4 py-4 backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Chrome Extension</p>
              <h1 className="font-display text-xl font-bold gradient-text">{APP_NAME}</h1>
            </div>
            <ThemeToggle />
          </div>
          <nav className="mt-3 grid grid-cols-2 gap-1.5 rounded-[24px] border border-border/60 bg-card/65 p-1">
            <Button
              className="rounded-[18px] px-1.5 py-2 text-xs"
              onClick={() => setGuestTab('translate')}
              variant={guestTab === 'translate' ? 'primary' : 'ghost'}
            >
              <ScanText className="h-3.5 w-3.5" />
              Translate
            </Button>
            <Button
              className="rounded-[18px] px-1.5 py-2 text-xs"
              onClick={() => setGuestTab('auth')}
              variant={guestTab === 'auth' ? 'primary' : 'ghost'}
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Button>
          </nav>
        </header>
        <main className="scrollbar-thin flex-1 overflow-y-auto px-4 py-4">
          {guestTab === 'translate' ? (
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
        </main>
      </div>
    );
  }

  return (
    <div className="panel-shell flex h-full flex-col text-foreground">
      <header className="sticky top-0 z-10 border-b border-border/70 bg-background/75 px-4 py-4 backdrop-blur-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Chrome Extension</p>
            <h1 className="font-display text-xl font-bold gradient-text">{APP_NAME}</h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button onClick={() => void logout()} variant="ghost" title="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="mt-1 text-xs text-muted-foreground truncate">
          {authState.user?.email}
        </div>
        <nav className="mt-3 grid grid-cols-4 gap-1.5 rounded-[24px] border border-border/60 bg-card/65 p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Button
                className="rounded-[18px] px-1.5 py-2 text-xs"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                variant={activeTab === tab.id ? 'primary' : 'ghost'}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Button>
            );
          })}
        </nav>
      </header>

      <main className="scrollbar-thin flex-1 overflow-y-auto px-4 py-4">
        {activeTab === 'translate' ? <TranslationView /> : null}
        {activeTab === 'history' ? <HistoryView /> : null}
        {activeTab === 'settings' ? <SettingsView /> : null}
        {activeTab === 'account' ? <AccountView /> : null}
      </main>
    </div>
  );
}
