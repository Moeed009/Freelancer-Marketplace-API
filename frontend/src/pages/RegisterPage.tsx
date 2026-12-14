import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserRole } from '../types/api';

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('CLIENT');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await register({ email, password, full_name: fullName || undefined, role });
      notify('Welcome to Atelier!');
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[78vh] flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 atelier-card overflow-hidden reveal">
        <div className="md:col-span-2 bg-[#171614] text-[#f6f3ec] p-8 flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 80%, #14533c 0%, transparent 60%), radial-gradient(circle at 90% 15%, #d94e28 0%, transparent 45%)',
            }}
          />
          <div className="relative">
            <span className="font-mono-data text-[11px] uppercase tracking-widest text-amber-300/90">
              Join the Roster
            </span>
            <h2 className="font-display text-3xl font-semibold mt-4 leading-tight">
              Hire with precision. Build with autonomy.
            </h2>
            <p className="mt-3 text-sm text-stone-300 leading-relaxed">
              Structured contracts, milestone deliverables, real-time messaging, and automated
              invoicing from day one.
            </p>
          </div>
          <div className="relative pt-8 border-t border-white/15 font-mono-data text-[11px] text-stone-400">
            VERIFIED CONTRACTS · REAL-TIME CHAT
          </div>
        </div>

        <div className="md:col-span-3 p-8 sm:p-10">
          <div className="mb-6">
            <p className="font-mono-data text-[11px] uppercase tracking-widest text-[var(--accent-forest)]">
              Create Account
            </p>
            <h1 className="font-display text-3xl font-semibold text-[var(--ink-primary)] mt-1">
              Open your Atelier ledger
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono-data uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                Select Role
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['CLIENT', 'FREELANCER'] as UserRole[]).map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setRole(r)}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      role === r
                        ? 'border-[var(--accent-forest)] bg-[var(--accent-forest-soft)] text-[var(--accent-forest)]'
                        : 'border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {r === 'CLIENT' ? 'Hire Talent (Client)' : 'Find Work (Freelancer)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono-data uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Amina Tariq"
                className="atelier-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono-data uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="atelier-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-mono-data uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="atelier-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-sm text-[var(--ink-secondary)]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[var(--accent-vermilion)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
