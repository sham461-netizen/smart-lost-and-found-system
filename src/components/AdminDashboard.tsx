import { useMemo } from 'react';
import { LayoutDashboard, Trash2, ShieldAlert, BarChart3 } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState, setState, pushNotification } from '@/services/store';
import { CITIES } from '@/services/seed';
import { averageScore } from '@/services/matchingEngine';
import { StatusPill, KindPill } from './Navbar';

/**
 * Admin Analytics & Moderation dashboard: KPI tiles, simple CSS bar charts
 * per city and per document type, and a moderation queue to remove reports.
 * Gated behind the Demo Admin Mode toggle or the admin account.
 */
export function AdminDashboard() {
  const { t, ts } = useLang();
  const s = useAppState();

  const stats = useMemo(() => {
    const open = s.reports.filter((r) => r.status === 'open').length;
    const resolved = s.reports.filter((r) => r.status === 'resolved').length;
    return { total: s.reports.length, open, resolved, avg: averageScore(s.matches) };
  }, [s]);

  const byCity = useMemo(() => {
    const c: Record<string, number> = {};
    for (const city of CITIES) c[city] = 0;
    for (const r of s.reports) c[r.city] = (c[r.city] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [s.reports]);

  const byType = useMemo(() => {
    const kinds = ['passport', 'national_id', 'driving_license'];
    return kinds.map((k) => ({ k, n: s.reports.filter((r) => r.kind === k).length }));
  }, [s.reports]);

  if (!s.demoAdmin && s.session !== 'admin') {
    return (
      <div className="card-base mx-auto max-w-md p-10 text-center">
        <ShieldAlert size={36} className="mx-auto mb-3 text-gold-dark" />
        <p className="font-bold text-wine">{t('adminOnly')}</p>
      </div>
    );
  }

  const maxCity = Math.max(1, ...byCity.map(([, n]) => n));
  const maxType = Math.max(1, ...byType.map((x) => x.n));

  function removeReport(id: string) {
    setState((st) => ({
      reports: st.reports.filter((r) => r.id !== id),
      messages: st.messages.filter((m) => m.reportId !== id),
      claims: st.claims.filter((c) => c.reportId !== id),
    }));
    pushNotification({
      kind: 'system',
      title: { en: 'Report removed', ar: 'تمت إزالة الإبلاغ' },
      body: { en: 'A report was removed by moderation.', ar: 'تمت إزالة أحد الإبلاغات بتوجيه من الإشراف.' },
    });
  }

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div className="text-center">
        <h1 className="flex items-center justify-center gap-2 text-2xl font-extrabold text-burgundy">
          <LayoutDashboard size={22} />
          {t('adminTitle')}
        </h1>
        <p className="mt-1 text-sm text-wine/60">{t('adminSubtitle')}</p>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: t('totalReports'), value: stats.total },
          { label: t('openReports'), value: stats.open },
          { label: t('resolvedReports'), value: stats.resolved },
          { label: t('avgMatchScore'), value: `${stats.avg}%` },
        ].map((kpi, i) => (
          <div key={i} className="card-base animate-rise p-4 text-center" style={{ animationDelay: `${i * 50}ms` }}>
            <p className="text-3xl font-extrabold text-burgundy">{kpi.value}</p>
            <p className="mt-1 text-xs font-semibold text-wine/50">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card-base p-5">
          <p className="mb-4 flex items-center gap-2 text-sm font-bold text-wine">
            <BarChart3 size={15} className="text-burgundy" />
            {t('reportsByCity')}
          </p>
          <div className="space-y-3">
            {byCity.map(([city, n]) => (
              <div key={city} className="flex items-center gap-3">
                <span className="w-20 shrink-0 text-xs font-semibold text-wine/60">{ts(city)}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full bg-burgundy transition-all" style={{ width: `${(n / maxCity) * 100}%` }} />
                </div>
                <span className="w-6 text-end text-xs font-bold text-wine">{n}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card-base p-5">
          <p className="mb-4 flex items-center gap-2 text-sm font-bold text-wine">
            <BarChart3 size={15} className="text-burgundy" />
            {t('reportsByType')}
          </p>
          <div className="space-y-3">
            {byType.map(({ k, n }) => (
              <div key={k} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-xs font-semibold text-wine/60">{ts(k)}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(n / maxType) * 100}%` }} />
                </div>
                <span className="w-6 text-end text-xs font-bold text-wine">{n}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Moderation queue */}
      <div className="card-base p-5">
        <p className="mb-3 text-sm font-bold text-wine">{t('moderation')}</p>
        <ul className="space-y-2">
          {s.reports.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream p-3 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.reportKind === 'lost' ? 'bg-burgundy text-white' : 'bg-gold text-wine'}`}>
                {r.reportKind === 'lost' ? t('lost') : t('found')}
              </span>
              <b className="text-wine">{r.holderName}</b>
              <KindPill kind={r.kind} />
              <StatusPill status={r.status} />
              <span className="text-xs text-wine/50">{ts(r.city)}</span>
              <button className="btn-outline ms-auto !px-2.5 !py-1 !text-xs text-danger" onClick={() => removeReport(r.id)}>
                <Trash2 size={13} />
                {t('removeReport')}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
