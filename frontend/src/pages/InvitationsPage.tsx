import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { engagementApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, SkeletonList, statusVariant } from '../components/UI';
import type { JobInvitation } from '../types/api';

export function InvitationsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<JobInvitation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await engagementApi.listInvitations());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load invitations', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (id: string, status: 'ACCEPTED' | 'DECLINED') => {
    try {
      await engagementApi.respondInvitation(id, status);
      notify(`Invitation ${status.toLowerCase()}.`);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update invitation', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Job Invitations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {user?.role === 'CLIENT'
            ? 'Direct invitations you have sent to freelancers.'
            : 'Direct job invitations received from clients.'}
        </p>
      </div>

      {loading ? (
        <SkeletonList count={2} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No invitations yet"
          description={
            user?.role === 'CLIENT'
              ? 'Visit Find Talent to invite freelancers directly to your published jobs.'
              : 'When clients invite you to apply for a job, invitations will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((inv) => (
            <div
              key={inv.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">Job #{inv.job_id.slice(0, 8)}</span>
                  <Badge variant={statusVariant(inv.status)}>{inv.status}</Badge>
                </div>
                {inv.message && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{inv.message}</p>
                )}
                <p className="text-xs text-slate-400 mt-1">
                  {new Date(inv.created_at).toLocaleString()}
                </p>
              </div>
              {user?.role === 'FREELANCER' && inv.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => respond(inv.id, 'ACCEPTED')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  <button
                    onClick={() => respond(inv.id, 'DECLINED')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-medium"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
