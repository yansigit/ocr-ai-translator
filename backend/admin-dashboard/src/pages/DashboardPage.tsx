import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { AdminDashboardStats } from '@shared/types';
import { BarChart3, Users, Zap, AlertTriangle } from 'lucide-react';

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: typeof Users; color: string }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon size={18} className="text-white" />
        </div>
        <span className="text-sm text-zinc-400">{label}</span>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard().then(setStats).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-zinc-400">Loading dashboard...</div>;
  }

  if (!stats) {
    return <div className="p-8 text-red-400">Failed to load dashboard</div>;
  }

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold text-white">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={stats.totalUsers} icon={Users} color="bg-blue-600" />
        <StatCard label="Active Today" value={stats.activeUsers} icon={Users} color="bg-green-600" />
        <StatCard label="Translations Today" value={stats.totalTranslationsToday} icon={Zap} color="bg-purple-600" />
        <StatCard label="Error Rate" value={`${(stats.errorRate * 100).toFixed(1)}%`} icon={AlertTriangle} color={stats.errorRate > 0.05 ? 'bg-red-600' : 'bg-zinc-700'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-lg font-semibold text-white mb-4">Overview</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">New Users Today</dt>
              <dd className="text-white font-medium">{stats.newUsersToday}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Translations This Month</dt>
              <dd className="text-white font-medium">{stats.totalTranslationsMonth.toLocaleString()}</dd>
            </div>
          </dl>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <BarChart3 size={18} />
            Top Models
          </h2>
          <ul className="space-y-2 text-sm">
            {stats.topModels.map((m) => (
              <li key={m.model} className="flex justify-between text-zinc-300">
                <span className="font-mono text-xs truncate max-w-[250px]">{m.model}</span>
                <span className="text-white font-medium">{m.count.toLocaleString()}</span>
              </li>
            ))}
            {stats.topModels.length === 0 && (
              <li className="text-zinc-500 italic">No usage data yet</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
