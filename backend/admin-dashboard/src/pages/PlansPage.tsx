import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Plus, Trash2, Pencil } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  priceCents: number;
  billingInterval: string;
  translationsPerDay: number;
  translationsPerMonth: number;
  maxImageSizeBytes: number;
  historySync: boolean;
  priorityQueue: boolean;
  customProviders: boolean;
  isActive?: boolean;
}

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const data = await api.getPlans();
      setPlans(data as Plan[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm(`Disable plan "${id}"? Users won't be able to select it.`)) return;
    await api.deletePlan(id);
    fetchPlans();
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Plans</h1>
        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
          <Plus size={16} /> Add Plan
        </button>
      </div>

      {loading ? (
        <div className="text-zinc-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  <p className="text-2xl font-bold text-white mt-1">
                    ${(plan.priceCents / 100).toFixed(2)}
                    <span className="text-sm text-zinc-400 font-normal">/{plan.billingInterval}</span>
                  </p>
                </div>
                <div className="flex gap-1">
                  <button className="p-2 text-zinc-400 hover:text-white transition-colors">
                    <Pencil size={14} />
                  </button>
                  {plan.id !== 'free' && (
                    <button
                      onClick={() => handleDelete(plan.id)}
                      className="p-2 text-zinc-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <dl className="text-sm space-y-2">
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Daily limit</dt>
                  <dd className="text-white">{plan.translationsPerDay.toLocaleString()}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Monthly limit</dt>
                  <dd className="text-white">{plan.translationsPerMonth.toLocaleString()}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Max image</dt>
                  <dd className="text-white">{(plan.maxImageSizeBytes / 1048576).toFixed(0)} MB</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">History sync</dt>
                  <dd className="text-white">{plan.historySync ? '✓' : '✗'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Priority queue</dt>
                  <dd className="text-white">{plan.priorityQueue ? '✓' : '✗'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Custom providers</dt>
                  <dd className="text-white">{plan.customProviders ? '✓' : '✗'}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
