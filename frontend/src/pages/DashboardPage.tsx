import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { SkeletonList, StatCard } from '../components/UI';
import type {
  ClientDashboard,
  ContractAnalytics,
  FreelancerDashboard,
  PerformanceAnalytics,
  SkillAnalyticsItem,
  TrendItem,
} from '../types/api';

const fmtPct = (v: number) => `${Math.round(v * 100)}%`;
const fmtMoney = (v: number) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<ClientDashboard | FreelancerDashboard | null>(null);
  const [perf, setPerf] = useState<PerformanceAnalytics | null>(null);
  const [contractStats, setContractStats] = useState<ContractAnalytics | null>(null);
  const [skills, setSkills] = useState<SkillAnalyticsItem[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const today = new Date();
    const sixMonthsAgo = new Date(today);
    sixMonthsAgo.setMonth(today.getMonth() - 6);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);

    Promise.all([
      analyticsApi.dashboard(),
      analyticsApi.performance(),
      analyticsApi.contracts(),
      analyticsApi.skills(),
      analyticsApi.trends(fmt(sixMonthsAgo), fmt(today), 'month').catch(() => ({ data: [] })),
    ])
      .then(([d, p, c, s, t]) => {
        if (!active) return;
        setDashboard(d);
        setPerf(p);
        setContractStats(c);
        setSkills(s.skills);
        setTrends(t.data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <SkeletonList count={3} />;

  return (
    <div className="space-y-7">
      <div className="atelier-card p-7 relative overflow-hidden reveal">
        <div
          className="absolute right-0 top-0 h-full w-1/3 opacity-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 80% 50%, var(--accent-forest), transparent 70%)',
          }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono-data text-[11px] uppercase tracking-widest text-[var(--accent-vermilion)]">
              {user?.role === 'CLIENT' ? 'Client Ledger' : 'Specialist Studio'} · Overview
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] mt-1">
              Welcome back, {user?.full_name || user?.email}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1.5 max-w-xl">
              {user?.role === 'CLIENT'
                ? 'Live pulse on your job briefs, incoming proposals, milestone approvals, and ledger spend.'
                : 'Live pulse on your active pitches, won contracts, deliverables, and settled earnings.'}
            </p>
          </div>
          <div className="flex gap-2.5">
            <Link to="/jobs" className="btn-primary px-4 py-2.5 text-sm">
              {user?.role === 'CLIENT' ? 'Manage Briefs' : 'Explore Briefs'}
            </Link>
            <Link to="/contracts" className="btn-ghost px-4 py-2.5 text-sm">
              Open Contracts
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {dashboard && dashboard.role === 'CLIENT' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Jobs Posted"
            value={dashboard.jobs_posted}
            sub={`${dashboard.published_jobs} published · ${dashboard.closed_jobs} closed`}
          />
          <StatCard
            label="Proposals Received"
            value={dashboard.proposals_received}
            sub={`${dashboard.accepted_proposals} accepted (${fmtPct(dashboard.proposal_acceptance_rate)})`}
          />
          <StatCard
            label="Contracts"
            value={dashboard.contracts}
            sub={`${dashboard.completed_contracts} completed (${fmtPct(dashboard.contract_completion_rate)})`}
          />
          <StatCard
            label="Completed Value"
            value={fmtMoney(dashboard.completed_contract_value)}
            sub={
              dashboard.average_review_rating
                ? `Avg rating: ${dashboard.average_review_rating.toFixed(1)} / 5`
                : 'No reviews yet'
            }
          />
        </div>
      )}

      {dashboard && dashboard.role === 'FREELANCER' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Proposals Submitted"
            value={dashboard.proposals_submitted}
            sub={`${dashboard.accepted_proposals} won (${fmtPct(dashboard.proposal_success_rate)})`}
          />
          <StatCard
            label="Contracts Won"
            value={dashboard.contracts_won}
            sub={`${dashboard.completed_contracts} completed (${fmtPct(dashboard.contract_completion_rate)})`}
          />
          <StatCard
            label="Completed Earnings"
            value={fmtMoney(dashboard.completed_contract_value)}
            sub="Total from completed contracts"
          />
          <StatCard
            label="Average Rating"
            value={dashboard.average_rating ? `${dashboard.average_rating.toFixed(1)} / 5` : '—'}
            sub={`${dashboard.rejected_proposals} rejected proposals`}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {contractStats && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Contracts & Milestones</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div className="p-3 rounded-xl bg-slate-50">
                <dt className="text-slate-500">Active Contracts</dt>
                <dd className="text-lg font-bold text-slate-900 mt-0.5">
                  {contractStats.active_contracts}
                </dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <dt className="text-slate-500">Total Milestones</dt>
                <dd className="text-lg font-bold text-slate-900 mt-0.5">
                  {contractStats.milestones_total}
                </dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <dt className="text-slate-500">Approved Milestones</dt>
                <dd className="text-lg font-bold text-emerald-700 mt-0.5">
                  {contractStats.milestones_approved} ({fmtPct(contractStats.milestone_approval_rate)})
                </dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <dt className="text-slate-500">Overdue Milestones</dt>
                <dd className="text-lg font-bold text-rose-600 mt-0.5">
                  {contractStats.milestones_overdue} ({fmtPct(contractStats.milestone_overdue_rate)})
                </dd>
              </div>
            </dl>
          </div>
        )}

        {perf && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Performance Metrics</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Milestone Approval Rate</span>
                <span className="font-semibold text-slate-900">
                  {fmtPct(perf.milestone_approval_rate)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Milestone Rejection Rate</span>
                <span className="font-semibold text-slate-900">
                  {fmtPct(perf.milestone_rejection_rate)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Avg Milestone Approval Time</span>
                <span className="font-semibold text-slate-900">
                  {perf.average_milestone_approval_hours != null
                    ? `${perf.average_milestone_approval_hours.toFixed(1)} hrs`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Avg Proposal → Completion</span>
                <span className="font-semibold text-slate-900">
                  {perf.average_proposal_to_contract_completion_hours != null
                    ? `${perf.average_proposal_to_contract_completion_hours.toFixed(1)} hrs`
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {trends.length > 0 && (
        <div className="atelier-card p-6 reveal stagger-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              6-Month Activity Trends
            </h2>
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Monthly cadence
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="jobs" name="Jobs" fill="#14533c" radius={[6, 6, 0, 0]} />
                <Bar dataKey="proposals" name="Proposals" fill="#d94e28" radius={[6, 6, 0, 0]} />
                <Bar dataKey="contracts" name="Contracts" fill="#b7791f" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {skills.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Top Skills Activity</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="pb-2.5 font-medium">Skill</th>
                  <th className="pb-2.5 font-medium">Jobs</th>
                  <th className="pb-2.5 font-medium">Proposals</th>
                  <th className="pb-2.5 font-medium">Accepted</th>
                  <th className="pb-2.5 font-medium">Contracts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {skills.map((s) => (
                  <tr key={s.skill}>
                    <td className="py-2.5 font-medium text-slate-900">{s.skill}</td>
                    <td className="py-2.5 text-slate-600">{s.job_count}</td>
                    <td className="py-2.5 text-slate-600">{s.proposal_count}</td>
                    <td className="py-2.5 text-slate-600">{s.accepted_proposals}</td>
                    <td className="py-2.5 text-slate-600">{s.contract_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
