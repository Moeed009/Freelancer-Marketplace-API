import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { Badge, SkeletonList, StatCard } from '../components/UI';
import type { AdminOverview, AdminUser } from '../types/api';

export function AdminPage() {
  const { notify } = useToast();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, us] = await Promise.all([adminApi.overview(), adminApi.listUsers()]);
      setOverview(ov);
      setUsers(us);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSuspend = async (u: AdminUser) => {
    try {
      await adminApi.suspendUser(u.id, !u.is_suspended);
      notify(u.is_suspended ? 'User reinstated.' : 'User suspended.');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update user', 'error');
    }
  };

  if (loading) return <SkeletonList count={3} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Panel</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Platform-wide health, revenue, user moderation, and open disputes.
        </p>
      </div>

      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Users"
            value={overview.total_users}
            sub={`${overview.total_clients} clients · ${overview.total_freelancers} freelancers`}
          />
          <StatCard
            label="Jobs"
            value={overview.total_jobs}
            sub={`${overview.published_jobs} published`}
          />
          <StatCard
            label="Contracts"
            value={overview.total_contracts}
            sub={`${overview.active_contracts} active · ${overview.open_disputes} open disputes`}
          />
          <StatCard
            label="Platform Revenue"
            value={`$${Number(overview.total_platform_fees).toFixed(2)}`}
            sub={`Volume: $${Number(overview.total_payment_volume).toFixed(2)}`}
          />
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-100 dark:border-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-3">
                  <p className="font-medium">{u.full_name || u.email}</p>
                  <p className="text-xs text-slate-400">{u.email}</p>
                </td>
                <td className="px-5 py-3">
                  <Badge variant={u.role === 'ADMIN' ? 'warning' : 'info'}>{u.role}</Badge>
                </td>
                <td className="px-5 py-3">
                  <Badge variant={u.is_suspended ? 'danger' : 'success'}>
                    {u.is_suspended ? 'SUSPENDED' : 'ACTIVE'}
                  </Badge>
                </td>
                <td className="px-5 py-3 text-right">
                  {u.role !== 'ADMIN' && (
                    <button
                      onClick={() => toggleSuspend(u)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                        u.is_suspended
                          ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      {u.is_suspended ? 'Reinstate' : 'Suspend'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
