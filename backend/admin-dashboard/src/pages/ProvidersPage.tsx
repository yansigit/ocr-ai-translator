import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Plus, Trash2, TestTube, Loader2, CheckCircle, XCircle, X } from 'lucide-react';

interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  models: string[];
  isActive: boolean;
  priority: number;
  costPer1kInput: number | null;
  costPer1kOutput: number | null;
}

interface ProviderForm {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string;
  priority: number;
  costPer1kInput: number;
  costPer1kOutput: number;
}

const EMPTY_FORM: ProviderForm = {
  id: '',
  name: '',
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  models: 'google/gemma-4-31b-it',
  priority: 100,
  costPer1kInput: 0,
  costPer1kOutput: 0,
};

export default function ProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, { success: boolean; message: string }>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProviderForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchProviders = async () => {
    setLoading(true);
    try {
      const data = await api.getProviders();
      setProviders(data as Provider[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProviders();
  }, []);

  const handleTest = async (id: string) => {
    setTesting(id);
    try {
      const result = await api.testProvider(id);
      setTestResult((prev) => ({
        ...prev,
        [id]: { success: result.success, message: result.success ? `OK (${result.model})` : result.error || 'Failed' },
      }));
    } catch (err) {
      setTestResult((prev) => ({ ...prev, [id]: { success: false, message: err instanceof Error ? err.message : 'Failed' } }));
    } finally {
      setTesting(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(`Delete provider "${id}"?`)) return;
    await api.deleteProvider(id);
    fetchProviders();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const models = form.models.split(',').map((m) => m.trim()).filter(Boolean);
      if (models.length === 0) {
        setFormError('At least one model is required.');
        return;
      }
      await api.createProvider({
        id: form.id,
        name: form.name,
        baseUrl: form.baseUrl,
        apiKey: form.apiKey,
        models,
        priority: form.priority,
        costPer1kInput: form.costPer1kInput,
        costPer1kOutput: form.costPer1kOutput,
      });
      setShowForm(false);
      setForm(EMPTY_FORM);
      fetchProviders();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create provider');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">AI Providers</h1>
        <button
          onClick={() => { setShowForm(true); setForm(EMPTY_FORM); setFormError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> Add Provider
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">New Provider</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-zinc-400 hover:text-white"><X size={18} /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">ID</label>
              <input required value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })}
                placeholder="openrouter" className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="OpenRouter" className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Base URL</label>
              <input required value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                placeholder="https://openrouter.ai/api/v1" className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white font-mono" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">API Key</label>
              <input required type="password" value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder="sk-or-..." className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white font-mono" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Models (comma-separated)</label>
              <input required value={form.models} onChange={(e) => setForm({ ...form, models: e.target.value })}
                placeholder="google/gemma-4-31b-it" className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white font-mono" />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Priority</label>
              <input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white" />
            </div>
          </div>
          {formError && <p className="text-sm text-red-400">{formError}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white">Cancel</button>
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium">
              {saving && <Loader2 size={14} className="animate-spin" />} Create Provider
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-zinc-400">Loading...</div>
      ) : (
        <div className="space-y-4">
          {providers.map((p) => (
            <div key={p.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-bold text-white">{p.name}</h3>
                    <span className={`px-2 py-0.5 rounded text-xs ${p.isActive ? 'bg-green-500/20 text-green-400' : 'bg-zinc-700 text-zinc-400'}`}>
                      {p.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="text-xs text-zinc-500">Priority: {p.priority}</span>
                  </div>
                  <p className="text-sm text-zinc-400 mt-1 font-mono">{p.baseUrl}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTest(p.id)}
                    disabled={testing === p.id}
                    className="flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs transition-colors"
                  >
                    {testing === p.id ? <Loader2 size={14} className="animate-spin" /> : <TestTube size={14} />}
                    Test
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="p-1.5 text-zinc-400 hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {testResult[p.id] && (
                <div className={`mt-3 flex items-center gap-2 text-sm ${testResult[p.id].success ? 'text-green-400' : 'text-red-400'}`}>
                  {testResult[p.id].success ? <CheckCircle size={14} /> : <XCircle size={14} />}
                  {testResult[p.id].message}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {p.models.map((m) => (
                  <span key={m} className="px-2 py-0.5 bg-zinc-800 rounded text-xs text-zinc-300 font-mono">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {providers.length === 0 && (
            <div className="text-center text-zinc-500 py-12">No providers configured</div>
          )}
        </div>
      )}
    </div>
  );
}
