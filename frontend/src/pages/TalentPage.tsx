import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Mail, Search } from 'lucide-react';
import { engagementApi, jobsApi, profileApi, skillsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Modal, PaginationBar, SkeletonList, statusVariant } from '../components/UI';
import type { AvailabilityStatus, FreelancerProfile, Job, Skill } from '../types/api';

export function TalentPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [profiles, setProfiles] = useState<FreelancerProfile[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [myPublishedJobs, setMyPublishedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [skillId, setSkillId] = useState('');
  const [availability, setAvailability] = useState<AvailabilityStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [inviteTarget, setInviteTarget] = useState<FreelancerProfile | null>(null);
  const [inviteJobId, setInviteJobId] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await profileApi.search({
        keyword: keyword.trim() || undefined,
        skill_id: skillId || undefined,
        availability: availability || undefined,
        page,
        page_size: 10,
      });
      setProfiles(res.items);
      setTotalPages(res.total_pages || 1);
    } finally {
      setLoading(false);
    }
  }, [keyword, skillId, availability, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    skillsApi.list().then(setSkills).catch(() => {});
    if (user?.role === 'CLIENT') {
      jobsApi
        .search({ mine: true, page_size: 50 })
        .then((res) => {
          const pub = res.items.filter((j) => j.status === 'PUBLISHED');
          setMyPublishedJobs(pub);
          if (pub.length > 0) setInviteJobId(pub[0].id);
        })
        .catch(() => {});
    }
  }, [user]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteTarget || !inviteJobId) return;
    try {
      await engagementApi.sendInvitation({
        job_id: inviteJobId,
        freelancer_id: inviteTarget.user_id,
        message: inviteMessage || undefined,
      });
      notify('Invitation sent to freelancer!');
      setInviteTarget(null);
      setInviteMessage('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send invitation', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="reveal">
        <p className="font-mono-data text-[11px] uppercase tracking-widest text-[var(--accent-forest)]">
          Verified Specialists
        </p>
        <h1 className="font-display text-3xl font-semibold text-[var(--ink-primary)] mt-1">
          Find Freelance Talent
        </h1>
        <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
          Explore independent specialists by craft, rate, and availability.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
            placeholder="Search by headline or bio..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={skillId}
          onChange={(e) => {
            setSkillId(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
        >
          <option value="">All Skills</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value as AvailabilityStatus | '');
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
        >
          <option value="">All Availability</option>
          <option value="AVAILABLE">Available</option>
          <option value="BUSY">Busy</option>
          <option value="NOT_AVAILABLE">Not Available</option>
        </select>
      </div>

      {loading ? (
        <SkeletonList count={3} />
      ) : profiles.length === 0 ? (
        <EmptyState
          title="No freelancer profiles found"
          description="Try clearing your filters or check back later."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="atelier-card atelier-card-hover p-6 flex flex-col justify-between reveal"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {p.headline || 'Freelancer'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {p.experience_years != null
                          ? `${p.experience_years} yrs experience`
                          : 'Experience N/A'}
                        {p.hourly_rate != null ? ` · $${p.hourly_rate}/hr` : ''}
                      </p>
                    </div>
                    <Badge variant={statusVariant(p.availability)}>{p.availability}</Badge>
                  </div>
                  {p.bio && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">{p.bio}</p>}
                  {p.skills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {p.skills.map((s) => (
                        <span
                          key={s.id}
                          className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium"
                        >
                          {s.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {user?.role === 'CLIENT' && myPublishedJobs.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                    <button
                      onClick={() => setInviteTarget(p)}
                      className="btn-primary flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Invite to Job
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <PaginationBar page={page} totalPages={totalPages} onChange={setPage} />
        </>
      )}

      <Modal
        open={!!inviteTarget}
        title={`Invite ${inviteTarget?.headline || 'Freelancer'}`}
        onClose={() => setInviteTarget(null)}
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Select Published Job</label>
            <select
              required
              value={inviteJobId}
              onChange={(e) => setInviteJobId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {myPublishedJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Message (Optional)</label>
            <textarea
              rows={3}
              value={inviteMessage}
              onChange={(e) => setInviteMessage(e.target.value)}
              placeholder="We'd love to have you apply for this project..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInviteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium"
            >
              Send Invite
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
