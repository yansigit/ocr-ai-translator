import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { UsageAnalytics, ModelAnalytics } from '@shared/types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function AnalyticsPage() {
  const [usage, setUsage] = useState<UsageAnalytics | null>(null);
  const [models, setModels] = useState<ModelAnalytics | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    Promise.all([
      api.getUsageAnalytics(days).then(setUsage),
      api.getModelAnalytics(days).then(setModels),
    ]);
  }, [days]);

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-sm"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {/* Usage chart */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Daily Translations</h2>
        {usage && usage.data.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={usage.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="date" tick={{ fill: '#999', fontSize: 12 }} />
              <YAxis tick={{ fill: '#999', fontSize: 12 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #333', borderRadius: 8 }}
                labelStyle={{ color: '#fff' }}
              />
              <Bar dataKey="successCount" name="Success" fill="#22c55e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="errorCount" name="Errors" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-zinc-500 italic">No data for this period</p>
        )}
      </div>

      {/* Model usage table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Model Usage</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-zinc-400">
              <th className="text-left p-3 font-medium">Model</th>
              <th className="text-left p-3 font-medium">Provider</th>
              <th className="text-right p-3 font-medium">Requests</th>
              <th className="text-right p-3 font-medium">Avg Latency</th>
              <th className="text-right p-3 font-medium">Input Tokens</th>
              <th className="text-right p-3 font-medium">Output Tokens</th>
            </tr>
          </thead>
          <tbody>
            {models?.data.map((m) => (
              <tr key={`${m.provider}-${m.model}`} className="border-b border-zinc-800/50">
                <td className="p-3 text-white font-mono text-xs">{m.model}</td>
                <td className="p-3 text-zinc-400">{m.provider}</td>
                <td className="p-3 text-right text-white">{m.count.toLocaleString()}</td>
                <td className="p-3 text-right text-zinc-300">{m.avgLatencyMs}ms</td>
                <td className="p-3 text-right text-zinc-400">{m.totalInputTokens.toLocaleString()}</td>
                <td className="p-3 text-right text-zinc-400">{m.totalOutputTokens.toLocaleString()}</td>
              </tr>
            ))}
            {(!models || models.data.length === 0) && (
              <tr><td colSpan={6} className="p-6 text-center text-zinc-500 italic">No model data</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
