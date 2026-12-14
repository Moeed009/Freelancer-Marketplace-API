import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      notify('Welcome back to Atelier!');
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[78vh] flex items-center justify-center">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 atelier-card overflow-hidden reveal">
        {/* Editorial Left Panel */}
        <div className="md:col-span-2 bg-[var(--accent-forest)] text-[#f6f3ec] p-8 flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 80% 20%, #f06449 0%, transparent 55%), radial-gradient(rgba(255,255,255,0.4) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 18px 18px',
            }}
          />
          <div className="relative">
            <span className="font-mono-data text-[11px] uppercase tracking-widest text-emerald-200/90">
              Atelier · Est. 2026
            </span>
            <h2 className="font-display text-3xl font-semibold mt-4 leading-tight">
              Crafted work, transparent milestones.
            </h2>
            <p className="mt-3 text-sm text-emerald-100/80 leading-relaxed">
              Where independent specialists and ambitious teams run proposals, escrow milestones,
              live chat, and instant Stripe ledger payouts in one quiet workspace.
            </p>
          </div>
          <div className="relative pt-8 border-t border-white/15 font-mono-data text-[11px] text-emerald-100/75 flex justify-between">
            <span>ESCROW PROTECTED</span>
            <span>10% FLAT FEE</span>
          </div>
        </div>

        {/* Form Panel */}
        <div className="md:col-span-3 p-8 sm:p-10">
          <div className="mb-7">
            <p className="font-mono-data text-[11px] uppercase tracking-widest text-[var(--accent-vermilion)]">
              Member Access
            </p>
            <h1 className="font-display text-3xl font-semibold text-[var(--ink-primary)] mt-1">
              Sign in to your studio
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono-data uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                Email Address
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="atelier-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Enter Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-7 text-sm text-[var(--ink-secondary)]">
            New to Atelier?{' '}
            <Link
              to="/register"
              className="font-semibold text-[var(--accent-vermilion)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
