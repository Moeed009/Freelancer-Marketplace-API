import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bookmark, Plus, Search, Send, Trash2 } from 'lucide-react';
import { engagementApi, jobsApi, proposalsApi, skillsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Modal, PaginationBar, SkeletonList, statusVariant } from '../components/UI';
import type { Job, JobStatus, RateType, Skill } from '../types/api';

export function JobsPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [filterSkillId, setFilterSkillId] = useState('');
  const [filterMinBudget, setFilterMinBudget] = useState('');
  const [filterMaxBudget, setFilterMaxBudget] = useState('');
  const [sortBy, setSortBy] = useState<'created_at' | 'budget_min' | 'budget_max'>('created_at');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [mineOnly, setMineOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  // Create job modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rateType, setRateType] = useState<RateType>('FIXED');
  const [budgetMin, setBudgetMin] = useState('200');
  const [budgetMax, setBudgetMax] = useState('1000');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  // Apply proposal modal
  const [applyJob, setApplyJob] = useState<Job | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [bidAmount, setBidAmount] = useState('');
  const [durationDays, setDurationDays] = useState('7');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await jobsApi.search({
        mine: mineOnly,
        keyword: keyword.trim() || undefined,
        skill_id: filterSkillId || undefined,
        min_budget: filterMinBudget ? Number(filterMinBudget) : undefined,
        max_budget: filterMaxBudget ? Number(filterMaxBudget) : undefined,
        sort_by: sortBy,
        sort_dir: 'desc',
        page,
        page_size: 10,
        status: mineOnly ? undefined : 'PUBLISHED',
      });
      setJobs(res.items);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load jobs', 'error');
    } finally {
      setLoading(false);
    }
  }, [keyword, filterSkillId, filterMinBudget, filterMaxBudget, sortBy, page, mineOnly, notify]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    skillsApi.list().then(setSkills).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    engagementApi
      .listSavedJobs()
      .then((list) => setSavedIds(new Set(list.map((s) => s.job_id))))
      .catch(() => {});
  }, [user]);

  const toggleSaveJob = async (jobId: string) => {
    if (!user) {
      notify('Please sign in to bookmark jobs', 'error');
      return;
    }
    try {
      if (savedIds.has(jobId)) {
        await engagementApi.unsaveJob(jobId);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
        notify('Removed from saved jobs');
      } else {
        await engagementApi.saveJob(jobId);
        setSavedIds((prev) => new Set(prev).add(jobId));
        notify('Job saved!');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update saved jobs', 'error');
    }
  };

  const handleCreateJob = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await jobsApi.create({
        title,
        description,
        rate_type: rateType,
        budget_min: Number(budgetMin),
        budget_max: Number(budgetMax),
        skill_ids: selectedSkills,
      });
      notify('Job created as DRAFT! Publish it so freelancers can apply.');
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setSelectedSkills([]);
      setMineOnly(true);
      loadJobs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create job', 'error');
    }
  };

  const handleStatusChange = async (jobId: string, status: JobStatus) => {
    try {
      await jobsApi.changeStatus(jobId, status);
      notify(`Job marked as ${status}`);
      loadJobs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await jobsApi.delete(jobId);
      notify('Draft job deleted');
      loadJobs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete job', 'error');
    }
  };

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    try {
      await proposalsApi.submit(applyJob.id, {
        cover_letter: coverLetter,
        bid_amount: Number(bidAmount),
        estimated_duration_days: Number(durationDays),
      });
      notify('Proposal submitted!');
      setApplyJob(null);
      setCoverLetter('');
      setBidAmount('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit proposal', 'error');
    }
  };

  const toggleSkill = (id: string) =>
    setSelectedSkills((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 reveal">
        <div>
          <p className="font-mono-data text-[11px] uppercase tracking-widest text-[var(--accent-vermilion)]">
            Open Commission Board
          </p>
          <h1 className="font-display text-3xl font-semibold text-[var(--ink-primary)] mt-1">
            Jobs Marketplace
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
            {mineOnly ? 'Manage briefs you have published.' : 'Curated opportunities from verified clients.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {user?.role === 'CLIENT' && (
            <>
              <button
                onClick={() => setMineOnly((v) => !v)}
                className={`px-4 py-2 text-sm transition ${
                  mineOnly
                    ? 'rounded-xl bg-[var(--accent-forest-soft)] border border-[var(--accent-forest)]/30 text-[var(--accent-forest)] font-semibold'
                    : 'btn-ghost'
                }`}
              >
                {mineOnly ? 'Showing: My Jobs' : 'My Posted Jobs'}
              </button>
              <button
                onClick={() => setCreateOpen(true)}
                className="btn-accent flex items-center gap-1.5 px-4 py-2 text-sm"
              >
                <Plus className="w-4 h-4" />
                Post Brief
              </button>
            </>
          )}
        </div>
      </div>

      {!mineOnly && (
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Search jobs..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-sm"
            />
          </div>
          <select
            value={filterSkillId}
            onChange={(e) => {
              setFilterSkillId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="">All Skills</option>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={filterMinBudget}
            onChange={(e) => {
              setFilterMinBudget(e.target.value);
              setPage(1);
            }}
            placeholder="Min $"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            value={filterMaxBudget}
            onChange={(e) => {
              setFilterMaxBudget(e.target.value);
              setPage(1);
            }}
            placeholder="Max $"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'created_at' | 'budget_min' | 'budget_max')}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="created_at">Newest</option>
            <option value="budget_max">Highest Budget</option>
            <option value="budget_min">Lowest Min Budget</option>
          </select>
          {user && (
            <button
              onClick={() => setSavedOnly((v) => !v)}
              className={`md:col-span-6 justify-self-start flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border ${
                savedOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {savedOnly ? 'Showing Saved Jobs Only' : `Saved Jobs (${savedIds.size})`}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <SkeletonList count={3} />
      ) : (savedOnly ? jobs.filter((j) => savedIds.has(j.id)) : jobs).length === 0 ? (
        <EmptyState
          title="No jobs found"
          description={
            mineOnly
              ? 'You have not posted any jobs yet. Click "Post Job" to create your first listing.'
              : 'No published jobs match your search right now.'
          }
        />
      ) : (
        <div className="grid gap-4">
          {(savedOnly ? jobs.filter((j) => savedIds.has(j.id)) : jobs).map((job) => (
            <div
              key={job.id}
              className="atelier-card atelier-card-hover p-6 reveal"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                      {job.title}
                    </h2>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                    <Badge>{job.rate_type}</Badge>
                  </div>
                  <p className="mt-2.5 text-sm text-[var(--ink-secondary)] whitespace-pre-line leading-relaxed">
                    {job.description}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-data text-lg font-semibold text-[var(--accent-forest)]">
                    ${job.budget_min} – ${job.budget_max}
                  </p>
                  <p className="font-mono-data text-[11px] text-[var(--ink-muted)] mt-0.5">
                    {new Date(job.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {job.skills.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {job.skills.map((s) => (
                    <span
                      key={s.id}
                      className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
                    >
                      {s.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                {user && (
                  <button
                    onClick={() => toggleSaveJob(job.id)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                      savedIds.has(job.id)
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {savedIds.has(job.id) ? 'Saved' : 'Save'}
                  </button>
                )}
                {user?.role === 'FREELANCER' && job.status === 'PUBLISHED' && (
                  <button
                    onClick={() => {
                      setApplyJob(job);
                      setBidAmount(String(job.budget_min));
                    }}
                    className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Submit Proposal
                  </button>
                )}

                {user?.id === job.client_id && job.status === 'DRAFT' && (
                  <>
                    <button
                      onClick={() => handleStatusChange(job.id, 'PUBLISHED')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                    >
                      Publish Job
                    </button>
                    <button
                      onClick={() => handleDeleteJob(job.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-medium hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </>
                )}

                {user?.id === job.client_id && job.status === 'PUBLISHED' && (
                  <button
                    onClick={() => handleStatusChange(job.id, 'CLOSED')}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                  >
                    Close Job
                  </button>
                )}
              </div>
            </div>
          ))}
          <PaginationBar page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      )}

      {/* Create Job Modal */}
      <Modal open={createOpen} title="Post a New Job" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateJob} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
            <input
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build a FastAPI + React SaaS Dashboard"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe scope, deliverables, and timeline..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Rate Type</label>
              <select
                value={rateType}
                onChange={(e) => setRateType(e.target.value as RateType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="FIXED">FIXED</option>
                <option value="HOURLY">HOURLY</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Min ($)</label>
              <input
                type="number"
                min={0}
                required
                value={budgetMin}
                onChange={(e) => setBudgetMin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Max ($)</label>
              <input
                type="number"
                min={0}
                required
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {skills.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Skills</label>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => toggleSkill(s.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                      selectedSkills.includes(s.id)
                        ? 'bg-[var(--accent-forest)] border-[var(--accent-forest)] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
            >
              Create Job
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply Modal */}
      <Modal
        open={!!applyJob}
        title={`Submit Proposal — ${applyJob?.title ?? ''}`}
        onClose={() => setApplyJob(null)}
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Cover Letter</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Explain why you're the best fit for this project..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Bid Amount ($)
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Est. Duration (Days)
              </label>
              <input
                type="number"
                min={1}
                required
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApplyJob(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
            >
              Send Proposal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
