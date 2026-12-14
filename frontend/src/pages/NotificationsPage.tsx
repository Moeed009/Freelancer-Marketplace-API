import { useCallback, useEffect, useState } from 'react';
import { notificationsApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Spinner, statusVariant } from '../components/UI';
import type { NotificationEvent, NotificationPreference } from '../types/api';

export function NotificationsPage() {
  const { notify } = useToast();
  const [events, setEvents] = useState<NotificationEvent[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ev, pr] = await Promise.all([
        notificationsApi.list(1, 30),
        notificationsApi.getPreferences(),
      ]);
      setEvents(ev.items);
      setPrefs(pr);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePref = async (pref: NotificationPreference) => {
    if (pref.mandatory) return;
    try {
      const updated = await notificationsApi.updatePreferences([
        { category: pref.category, channel: pref.channel, enabled: !pref.enabled },
      ]);
      setPrefs(updated);
      notify('Preferences updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update preference', 'error');
    }
  };

  if (loading) return <Spinner label="Loading notifications..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          View delivery history and control your notification preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
          {events.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Updates on jobs, proposals, contracts, and milestones will appear here."
            />
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
              {events.map((ev) => (
                <div key={ev.id} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{ev.event_type}</span>
                      <Badge>{ev.category}</Badge>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ev.deliveries.map((d, idx) => (
                      <Badge key={idx} variant={statusVariant(d.status)}>
                        {d.channel}: {d.status}
                        {d.destination_masked ? ` (${d.destination_masked})` : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Preferences</h2>
          <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
            {prefs.map((p) => (
              <div
                key={`${p.category}-${p.channel}`}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{p.category}</p>
                  <p className="text-xs text-slate-500">
                    {p.channel} {p.mandatory ? '· Mandatory' : ''}
                  </p>
                </div>
                <button
                  disabled={p.mandatory}
                  onClick={() => togglePref(p)}
                  className={`w-11 h-6 rounded-full transition relative ${
                    p.enabled ? 'bg-[var(--accent-forest)]' : 'bg-slate-200'
                  } ${p.mandatory ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white shadow-xs transform transition ${
                      p.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
