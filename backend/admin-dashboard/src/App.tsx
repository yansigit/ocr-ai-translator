import { useState, type ReactNode } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import AnalyticsPage from './pages/AnalyticsPage';
import PlansPage from './pages/PlansPage';
import ProvidersPage from './pages/ProvidersPage';
import SystemPage from './pages/SystemPage';
import {
  LayoutDashboard,
  Users,
  BarChart3,
  CreditCard,
  Cpu,
  Settings,
  LogOut,
} from 'lucide-react';
import { cn } from './lib/cn';

type Page = 'dashboard' | 'users' | 'analytics' | 'plans' | 'providers' | 'system';

const navItems: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'plans', label: 'Plans', icon: CreditCard },
  { id: 'providers', label: 'Providers', icon: Cpu },
  { id: 'system', label: 'System', icon: Settings },
];

const pages: Record<Page, ReactNode> = {
  dashboard: <DashboardPage />,
  users: <UsersPage />,
  analytics: <AnalyticsPage />,
  plans: <PlansPage />,
  providers: <ProvidersPage />,
  system: <SystemPage />,
};

function AdminShell() {
  const { isAuthenticated, logout } = useAuth();
  const [activePage, setActivePage] = useState<Page>('dashboard');

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="flex h-screen bg-zinc-950">
      {/* Sidebar */}
      <aside className="w-64 bg-zinc-900 border-r border-zinc-800 flex flex-col">
        <div className="p-5 border-b border-zinc-800">
          <h1 className="text-lg font-bold text-white">Kimchigoose AI Translator</h1>
          <p className="text-xs text-zinc-500">Admin Dashboard</p>
        </div>
        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                activePage === item.id
                  ? 'bg-blue-600/10 text-blue-400'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800',
              )}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-zinc-800">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-colors"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {pages[activePage]}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AdminShell />
    </AuthProvider>
  );
}
