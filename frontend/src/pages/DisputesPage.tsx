import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { contractsApi, disputesApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Modal, SkeletonList, statusVariant } from '../components/UI';
import type { Contract, Dispute, DisputeStatus } from '../types/api';

export function DisputesPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [contractId, setContractId] = useState('');
  const [reason, setReason] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');

  const [resolveTarget, setResolveTarget] = useState<Dispute | null>(null);
  const [resolveStatus, setResolveStatus] = useState<DisputeStatus>('RESOLVED_CLIENT');
  const [resolutionNote, setResolutionNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dList, cPage] = await Promise.all([
        disputesApi.list(),
        contractsApi.listMine(1, 50).catch(() => ({ items: [] })),
      ]);
      setDisputes(dList);
      setContracts(cPage.items);
      if (cPage.items.length > 0 && !contractId) setContractId(cPage.items[0].id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load disputes', 'error');
    } finally {
      setLoading(false);
    }
  }, [contractId, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await disputesApi.create({
        contract_id: contractId,
        reason,
        evidence_url: evidenceUrl || undefined,
      });
      notify('Dispute submitted for review.');
      setCreateOpen(false);
      setReason('');
      setEvidenceUrl('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create dispute', 'error');
    }
  };

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    try {
      await disputesApi.resolve(resolveTarget.id, resolveStatus, resolutionNote);
      notify('Dispute resolved.');
      setResolveTarget(null);
      setResolutionNote('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to resolve dispute', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dispute Resolution</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Raise and track contract or milestone disputes.
          </p>
        </div>
        {contracts.length > 0 && (
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700"
          >
            <Plus className="w-4 h-4" />
            Raise Dispute
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonList count={2} />
      ) : disputes.length === 0 ? (
        <EmptyState
          title="No disputes"
          description="All your contracts are running smoothly with no open disputes."
        />
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => (
            <div
              key={d.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-500" />
                  <span className="font-semibold text-sm">
                    Contract #{d.contract_id.slice(0, 8)}
                  </span>
                  <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(d.created_at).toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{d.reason}</p>
              {d.evidence_url && (
                <a
                  href={d.evidence_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[var(--accent-forest)] hover:underline inline-block"
                >
                  View Attached Evidence
                </a>
              )}
              {d.resolution_note && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Resolution:</span> {d.resolution_note}
                </div>
              )}
              {user?.role === 'ADMIN' && (d.status === 'OPEN' || d.status === 'UNDER_REVIEW') && (
                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => setResolveTarget(d)}
                    className="px-3.5 py-1.5 rounded-xl bg-[var(--accent-forest)] text-white text-xs font-medium hover:bg-[var(--accent-forest-hover)]"
                  >
                    Resolve Dispute
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} title="Raise a Dispute" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Contract</label>
            <select
              required
              value={contractId}
              onChange={(e) => setContractId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  Contract #{c.id.slice(0, 8)} (${c.agreed_amount})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the issue in detail..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Evidence URL (Optional)
            </label>
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium"
            >
              Submit Dispute
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!resolveTarget}
        title="Resolve Dispute (Admin)"
        onClose={() => setResolveTarget(null)}
      >
        <form onSubmit={handleResolve} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Outcome</label>
            <select
              value={resolveStatus}
              onChange={(e) => setResolveStatus(e.target.value as DisputeStatus)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              <option value="RESOLVED_CLIENT">RESOLVED_CLIENT</option>
              <option value="RESOLVED_FREELANCER">RESOLVED_FREELANCER</option>
              <option value="DISMISSED">DISMISSED</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Resolution Note</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium"
            >
              Save Resolution
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
