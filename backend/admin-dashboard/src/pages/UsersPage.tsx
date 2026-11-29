import { useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: string;
  planId: string;
  subscriptionStatus: string | null;
  isBanned: boolean;
  createdAt: number;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getUsers({ page, search: search || undefined, limit: 20 });
      setUsers(data.items as UserRow[]);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleBan = async (id: string) => {
    const reason = prompt('Ban reason:');
    if (!reason) return;
    await api.banUser(id, reason);
    fetchUsers();
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Users ({total})</h1>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="Search email or name..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9 pr-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-72"
          />
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-zinc-400">
              <th className="text-left p-4 font-medium">Email</th>
              <th className="text-left p-4 font-medium">Name</th>
              <th className="text-left p-4 font-medium">Plan</th>
              <th className="text-left p-4 font-medium">Role</th>
              <th className="text-left p-4 font-medium">Status</th>
              <th className="text-left p-4 font-medium">Joined</th>
              <th className="text-right p-4 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center text-zinc-500">Loading...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-zinc-500">No users found</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="border-b border-zinc-800/50 hover:bg-zinc-800/30">
                  <td className="p-4 text-white font-mono text-xs">{u.email}</td>
                  <td className="p-4 text-zinc-300">{u.name || '—'}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${u.planId === 'pro' ? 'bg-blue-500/20 text-blue-400' : u.planId === 'enterprise' ? 'bg-purple-500/20 text-purple-400' : 'bg-zinc-700 text-zinc-300'}`}>
                      {u.planId}
                    </span>
                  </td>
                  <td className="p-4 text-zinc-300 capitalize">{u.role}</td>
                  <td className="p-4">
                    {u.isBanned ? (
                      <span className="px-2 py-0.5 rounded text-xs bg-red-500/20 text-red-400">Banned</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs bg-green-500/20 text-green-400">Active</span>
                    )}
                  </td>
                  <td className="p-4 text-zinc-400 text-xs">
                    {new Date(u.createdAt * 1000).toLocaleDateString()}
                  </td>
                  <td className="p-4 text-right">
                    {!u.isBanned && u.role !== 'admin' && (
                      <button
                        onClick={() => handleBan(u.id)}
                        className="text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        Ban
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="p-2 text-zinc-400 hover:text-white disabled:opacity-30 transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm text-zinc-400">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="p-2 text-zinc-400 hover:text-white disabled:opacity-30 transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
