import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle,
  CreditCard,
  Plus,
  Star,
  Upload,
  XCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { contractsApi, milestonesApi, paymentsApi, reviewsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Modal, Spinner, statusVariant } from '../components/UI';
import type { Contract, Milestone } from '../types/api';

export function ContractsPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [milestonesByContract, setMilestonesByContract] = useState<Record<string, Milestone[]>>({});

  // Add milestone modal
  const [addMsContractId, setAddMsContractId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msDesc, setMsDesc] = useState('');
  const [msAmount, setMsAmount] = useState('');
  const [msDueDate, setMsDueDate] = useState('');

  // Review modal
  const [reviewContractId, setReviewContractId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await contractsApi.listMine(1, 50);
      setContracts(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load contracts', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const loadMilestones = async (contractId: string) => {
    try {
      const list = await milestonesApi.list(contractId);
      setMilestonesByContract((prev) => ({ ...prev, [contractId]: list }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load milestones', 'error');
    }
  };

  const toggleExpand = (contractId: string) => {
    if (expandedId === contractId) {
      setExpandedId(null);
    } else {
      setExpandedId(contractId);
      loadMilestones(contractId);
    }
  };

  const handleContractStatus = async (contractId: string, status: 'COMPLETED' | 'CANCELLED') => {
    try {
      await contractsApi.updateStatus(contractId, status);
      notify(`Contract marked as ${status}.`);
      loadContracts();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update contract', 'error');
    }
  };

  const handleAddMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!addMsContractId) return;
    try {
      await milestonesApi.create(addMsContractId, {
        title: msTitle,
        description: msDesc || undefined,
        amount: Number(msAmount),
        due_date: msDueDate || undefined,
      });
      notify('Milestone added!');
      const cid = addMsContractId;
      setAddMsContractId(null);
      setMsTitle('');
      setMsDesc('');
      setMsAmount('');
      setMsDueDate('');
      loadMilestones(cid);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add milestone', 'error');
    }
  };

  const handleMilestoneStatus = async (
    contractId: string,
    milestoneId: string,
    status: 'SUBMITTED' | 'APPROVED' | 'REJECTED'
  ) => {
    try {
      await milestonesApi.updateStatus(milestoneId, status);
      notify(`Milestone ${status.toLowerCase()}.`);
      loadMilestones(contractId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update milestone', 'error');
    }
  };

  const handleDeliverableUpload = async (contractId: string, milestoneId: string, file: File) => {
    try {
      await milestonesApi.submitDeliverable(milestoneId, file);
      notify('Deliverable uploaded and milestone submitted!');
      loadMilestones(contractId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Deliverable upload failed', 'error');
    }
  };

  const handlePayMilestone = async (milestoneId: string) => {
    try {
      const res = await paymentsApi.createCheckout(milestoneId);
      window.open(res.checkout_url, '_blank', 'noopener,noreferrer');
      notify('Stripe checkout opened in a new tab.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to start checkout', 'error');
    }
  };

  const handleCreateReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewContractId) return;
    try {
      await reviewsApi.create(reviewContractId, { rating, comment: comment || undefined });
      notify('Review submitted!');
      setReviewContractId(null);
      setRating(5);
      setComment('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit review', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Contracts & Milestones</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage active agreements, track deliverables, process Stripe payments, and leave reviews.
        </p>
      </div>

      {loading ? (
        <Spinner label="Loading contracts..." />
      ) : contracts.length === 0 ? (
        <EmptyState
          title="No contracts yet"
          description="Contracts are created automatically when a client accepts a freelancer's proposal."
        />
      ) : (
        <div className="space-y-4">
          {contracts.map((c) => {
            const isExpanded = expandedId === c.id;
            const milestones = milestonesByContract[c.id] || [];
            const isClient = user?.id === c.client_id;

            return (
              <div key={c.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900">
                        Contract #{c.id.slice(0, 8)}
                      </h2>
                      <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      Agreed Amount:{' '}
                      <span className="font-semibold text-slate-900">${c.agreed_amount}</span> ·
                      Created {new Date(c.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {c.status === 'ACTIVE' && isClient && (
                      <>
                        <button
                          onClick={() => setAddMsContractId(c.id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--accent-forest-soft)] text-[var(--accent-forest)] text-xs font-medium hover:bg-[var(--accent-forest-soft)]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Milestone
                        </button>
                        <button
                          onClick={() => handleContractStatus(c.id, 'COMPLETED')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                        >
                          Complete
                        </button>
                      </>
                    )}
                    {c.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleContractStatus(c.id, 'CANCELLED')}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                    {c.status === 'COMPLETED' && (
                      <button
                        onClick={() => setReviewContractId(c.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium hover:bg-amber-100"
                      >
                        <Star className="w-3.5 h-3.5" />
                        Leave Review
                      </button>
                    )}
                    <button
                      onClick={() => toggleExpand(c.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                    >
                      Milestones
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/70 p-6 space-y-3">
                    {milestones.length === 0 ? (
                      <p className="text-sm text-slate-500">No milestones added yet.</p>
                    ) : (
                      milestones.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-900 text-sm">{m.title}</span>
                              <Badge variant={statusVariant(m.status)}>{m.status}</Badge>
                            </div>
                            {m.description && (
                              <p className="text-xs text-slate-500 mt-1">{m.description}</p>
                            )}
                            <p className="text-xs text-slate-500 mt-1">
                              ${m.amount}
                              {m.due_date ? ` · Due ${m.due_date}` : ''}
                              {m.deliverable_url && (
                                <>
                                  {' · '}
                                  <a
                                    href={m.deliverable_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[var(--accent-forest)] hover:underline"
                                  >
                                    View Deliverable
                                  </a>
                                </>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {c.status === 'ACTIVE' &&
                              !isClient &&
                              (m.status === 'PENDING' || m.status === 'REJECTED') && (
                                <>
                                  <button
                                    onClick={() => handleMilestoneStatus(c.id, m.id, 'SUBMITTED')}
                                    className="px-3 py-1.5 rounded-lg bg-[var(--accent-forest)] text-white text-xs font-medium hover:bg-[var(--accent-forest-hover)]"
                                  >
                                    Mark Submitted
                                  </button>
                                  <label className="cursor-pointer flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50">
                                    <Upload className="w-3.5 h-3.5" />
                                    Upload Deliverable
                                    <input
                                      type="file"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleDeliverableUpload(c.id, m.id, file);
                                      }}
                                    />
                                  </label>
                                </>
                              )}

                            {c.status === 'ACTIVE' && isClient && m.status === 'SUBMITTED' && (
                              <>
                                <button
                                  onClick={() => handleMilestoneStatus(c.id, m.id, 'APPROVED')}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleMilestoneStatus(c.id, m.id, 'REJECTED')}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </>
                            )}

                            {c.status !== 'CANCELLED' && isClient && (
                              <button
                                onClick={() => handlePayMilestone(m.id)}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                Pay with Stripe
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Milestone Modal */}
      <Modal
        open={!!addMsContractId}
        title="Add Milestone"
        onClose={() => setAddMsContractId(null)}
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
            <input
              required
              minLength={2}
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g. Phase 1 API Implementation"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={msDesc}
              onChange={(e) => setMsDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Amount ($)</label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={msAmount}
                onChange={(e) => setMsAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={msDueDate}
                onChange={(e) => setMsDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddMsContractId(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium"
            >
              Add Milestone
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={!!reviewContractId}
        title="Leave a Review"
        onClose={() => setReviewContractId(null)}
      >
        <form onSubmit={handleCreateReview} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Rating (1-5)</label>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} Star{r > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Comment</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience working together..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewContractId(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium"
            >
              Submit Review
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
