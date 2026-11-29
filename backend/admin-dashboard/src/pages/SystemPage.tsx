import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { SystemHealth } from '@shared/types';
import { CheckCircle, XCircle, AlertTriangle, Save } from 'lucide-react';

function HealthBadge({ status }: { status: string }) {
  const colors = {
    healthy: 'bg-green-500/20 text-green-400',
    degraded: 'bg-yellow-500/20 text-yellow-400',
    unhealthy: 'bg-red-500/20 text-red-400',
  };
  const icons = {
    healthy: <CheckCircle size={14} />,
    degraded: <AlertTriangle size={14} />,
    unhealthy: <XCircle size={14} />,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${colors[status as keyof typeof colors] || colors.unhealthy}`}>
      {icons[status as keyof typeof icons]}
      {status}
    </span>
  );
}

interface Flag {
  key: string;
  value: string;
  description: string | null;
}

export default function SystemPage() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [editingFlag, setEditingFlag] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    api.getHealth().then(setHealth);
    api.getFlags().then(setFlags);
  }, []);

  const handleSaveFlag = async (key: string) => {
    await api.updateFlag(key, editValue);
    setEditingFlag(null);
    api.getFlags().then(setFlags);
  };

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold text-white">System</h1>

      {/* Health */}
      {health && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-4 mb-4">
            <h2 className="text-lg font-semibold text-white">Health Status</h2>
            <HealthBadge status={health.status} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-800 rounded-lg p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-zinc-400">D1 Database</span>
                <HealthBadge status={health.d1.status} />
              </div>
            </div>
            <div className="bg-zinc-800 rounded-lg p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-zinc-400">KV Store</span>
                <HealthBadge status={health.kv.status} />
              </div>
            </div>
          </div>
          <div className="mt-4 text-xs text-zinc-500 space-x-4">
            <span>Version: {health.version}</span>
            <span>Environment: {health.environment}</span>
          </div>
        </div>
      )}

      {/* Feature Flags */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Feature Flags</h2>
        <div className="space-y-3">
          {flags.map((flag) => (
            <div key={flag.key} className="flex items-center justify-between bg-zinc-800 rounded-lg p-4">
              <div className="flex-1">
                <p className="text-white text-sm font-medium font-mono">{flag.key}</p>
                {flag.description && (
                  <p className="text-xs text-zinc-500 mt-0.5">{flag.description}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                {editingFlag === flag.key ? (
                  <>
                    <input
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="px-2 py-1 bg-zinc-700 border border-zinc-600 rounded text-white text-sm w-40"
                    />
                    <button
                      onClick={() => handleSaveFlag(flag.key)}
                      className="p-1.5 text-green-400 hover:text-green-300"
                    >
                      <Save size={14} />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => { setEditingFlag(flag.key); setEditValue(flag.value); }}
                    className="px-3 py-1 bg-zinc-700 rounded text-sm text-zinc-300 hover:bg-zinc-600 transition-colors font-mono"
                  >
                    {flag.value}
                  </button>
                )}
              </div>
            </div>
          ))}
          {flags.length === 0 && (
            <p className="text-zinc-500 italic text-sm">No feature flags configured</p>
          )}
        </div>
      </div>
    </div>
  );
}
