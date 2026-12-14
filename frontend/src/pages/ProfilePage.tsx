import { useEffect, useState, type FormEvent } from 'react';
import { Camera, Plus, Star } from 'lucide-react';
import { profileApi, reviewsApi, skillsApi, userApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Spinner } from '../components/UI';
import type { AvailabilityStatus, FreelancerProfile, Review, Skill } from '../types/api';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [skills, setSkills] = useState<Skill[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);

  // Freelancer profile fields
  const [profile, setProfile] = useState<FreelancerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [availability, setAvailability] = useState<AvailabilityStatus>('AVAILABLE');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  useEffect(() => {
    setFullName(user?.full_name || '');
    skillsApi.list().then(setSkills).catch(() => {});
    if (user?.id) {
      reviewsApi.listForUser(user.id).then((r) => setReviews(r.items)).catch(() => {});
    }
    if (user?.role === 'FREELANCER') {
      setLoadingProfile(true);
      profileApi
        .getMine()
        .then((p) => {
          setProfile(p);
          setHeadline(p.headline || '');
          setBio(p.bio || '');
          setHourlyRate(p.hourly_rate != null ? String(p.hourly_rate) : '');
          setExperienceYears(p.experience_years != null ? String(p.experience_years) : '');
          setAvailability(p.availability);
          setSelectedSkills(p.skills.map((s) => s.id));
        })
        .catch(() => setProfile(null))
        .finally(() => setLoadingProfile(false));
    }
  }, [user]);

  const handleUpdateAccount = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await userApi.updateMe(fullName);
      await refreshUser();
      notify('Account updated!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleAvatarUpload = async (file: File) => {
    try {
      await userApi.uploadAvatar(file);
      await refreshUser();
      notify('Profile picture updated!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Avatar upload failed', 'error');
    }
  };

  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSkill.trim()) return;
    try {
      const created = await skillsApi.create(newSkill.trim());
      setSkills((prev) => [...prev, created]);
      setNewSkill('');
      notify(`Skill "${created.name}" created!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add skill', 'error');
    }
  };

  const handleSaveFreelancerProfile = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      headline: headline || undefined,
      bio: bio || undefined,
      hourly_rate: hourlyRate ? Number(hourlyRate) : undefined,
      experience_years: experienceYears ? Number(experienceYears) : undefined,
      availability,
      skill_ids: selectedSkills,
    };
    try {
      const saved = profile
        ? await profileApi.update(payload)
        : await profileApi.create(payload);
      setProfile(saved);
      notify('Freelancer profile saved!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile', 'error');
    }
  };

  const toggleSkill = (id: string) =>
    setSelectedSkills((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account & Profile</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your personal details, skills, and reviews.
        </p>
      </div>

      {/* Account Settings */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-4">
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name || user.email}
              className="w-16 h-16 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[var(--accent-forest-soft)] text-[var(--accent-forest)] font-bold text-xl flex items-center justify-center">
              {(user?.full_name || user?.email || 'U')[0].toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-semibold text-slate-900">{user?.email}</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant="info">{user?.role}</Badge>
              <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-forest)] hover:underline">
                <Camera className="w-3.5 h-3.5" />
                Change Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleAvatarUpload(file);
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <form onSubmit={handleUpdateAccount} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
          >
            Save Name
          </button>
        </form>
      </div>

      {/* Freelancer Profile */}
      {user?.role === 'FREELANCER' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Freelancer Profile</h2>
          {loadingProfile ? (
            <Spinner />
          ) : (
            <form onSubmit={handleSaveFreelancerProfile} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Headline</label>
                <input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Senior Full-Stack Python & React Engineer"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Hourly Rate ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Experience (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Availability
                  </label>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  >
                    <option value="AVAILABLE">AVAILABLE</option>
                    <option value="BUSY">BUSY</option>
                    <option value="NOT_AVAILABLE">NOT_AVAILABLE</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Skills</label>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => toggleSkill(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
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

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
              >
                {profile ? 'Update Freelancer Profile' : 'Create Freelancer Profile'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Skills Catalog */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Marketplace Skills Catalog</h2>
        <form onSubmit={handleAddSkill} className="flex gap-2">
          <input
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder="Add a new skill tag (e.g. FastAPI, React, PostgreSQL)"
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Skill
          </button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <span
              key={s.id}
              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium"
            >
              {s.name}
            </span>
          ))}
        </div>
      </div>

      {/* Reviews */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Reviews Received ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">No reviews received yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((r) => (
              <div key={r.id} className="py-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                  <span className="ml-2 text-xs text-slate-400">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
                {r.comment && <p className="text-sm text-slate-700 mt-1">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
