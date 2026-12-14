import { useCallback, useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { jobsApi, proposalsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Spinner, statusVariant } from '../components/UI';
import type { Job, Proposal } from '../types/api';

export function ProposalsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadClientJobs = useCallback(async () => {
    const res = await jobsApi.search({ mine: true, page_size: 50 });
    setMyJobs(res.items);
    if (res.items.length > 0 && !selectedJobId) {
      setSelectedJobId(res.items[0].id);
    } else if (res.items.length === 0) {
      setLoading(false);
    }
  }, [selectedJobId]);

  const loadProposals = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (user.role === 'FREELANCER') {
        const res = await proposalsApi.listMine(1, 50);
        setProposals(res.items);
      } else if (selectedJobId) {
        const res = await proposalsApi.listReceivedForJob(selectedJobId, 1, 50);
        setProposals(res.items);
      } else {
        setProposals([]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load proposals', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, selectedJobId, notify]);

  useEffect(() => {
    if (user?.role === 'CLIENT') {
      loadClientJobs();
    }
  }, [user, loadClientJobs]);

  useEffect(() => {
    if (user?.role === 'FREELANCER' || selectedJobId) {
      loadProposals();
    }
  }, [user, selectedJobId, loadProposals]);

  const handleAccept = async (proposalId: string) => {
    try {
      await proposalsApi.accept(proposalId);
      notify('Proposal accepted! Contract created.');
      loadProposals();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to accept proposal', 'error');
    }
  };

  const handleStatus = async (proposalId: string, status: 'REJECTED' | 'WITHDRAWN') => {
    try {
      await proposalsApi.updateStatus(proposalId, status);
      notify(`Proposal ${status.toLowerCase()}.`);
      loadProposals();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update proposal', 'error');
    }
  };

  const handleDelete = async (proposalId: string) => {
    try {
      await proposalsApi.delete(proposalId);
      notify('Proposal deleted.');
      loadProposals();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete proposal', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {user?.role === 'CLIENT' ? 'Received Proposals' : 'My Proposals'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user?.role === 'CLIENT'
              ? 'Review bids submitted for your posted jobs and hire freelancers.'
              : 'Track proposals you have submitted to jobs.'}
          </p>
        </div>

        {user?.role === 'CLIENT' && myJobs.length > 0 && (
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {myJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <Spinner label="Loading proposals..." />
      ) : proposals.length === 0 ? (
        <EmptyState
          title="No proposals yet"
          description={
            user?.role === 'CLIENT'
              ? 'No freelancers have submitted proposals for this job yet.'
              : 'Browse open jobs and submit your first proposal.'
          }
        />
      ) : (
        <div className="grid gap-4">
          {proposals.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                    <span className="text-xs text-slate-400">
                      {new Date(p.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-2 whitespace-pre-line">{p.cover_letter}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-slate-900">${p.bid_amount}</p>
                  <p className="text-xs text-slate-500">{p.estimated_duration_days} days</p>
                </div>
              </div>

              {p.status === 'PENDING' && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end gap-2">
                  {user?.role === 'CLIENT' ? (
                    <>
                      <button
                        onClick={() => handleAccept(p.id)}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept & Hire
                      </button>
                      <button
                        onClick={() => handleStatus(p.id, 'REJECTED')}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleStatus(p.id, 'WITHDRAWN')}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                      >
                        Withdraw
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
