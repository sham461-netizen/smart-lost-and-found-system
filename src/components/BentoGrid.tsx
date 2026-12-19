import { useMemo, useState } from 'react';
import { Search, MapPin, Calendar, FileText, LayoutGrid, Info } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState } from '@/services/store';
import { CITIES } from '@/services/seed';
import { StatusPill, KindPill } from './Navbar';
import type { DocReport, DocKind } from '@/types';

/**
 * Bento-grid listing of all reports with live search and filters.
 * Includes a couple of wider "featured" tiles for the bento layout feel.
 */
export function BentoGrid({ onOpen }: { onOpen: (r: DocReport) => void }) {
  const { t, ts } = useLang();
  const s = useAppState();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | DocKind>('all');
  const [city, setCity] = useState<'all' | string>('all');
  const [reportKind, setReportKind] = useState<'all' | 'lost' | 'found'>('all');

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.reports
      .filter((r) => (kind === 'all' || r.kind === kind) && (city === 'all' || r.city === city) && (reportKind === 'all' || r.reportKind === reportKind))
      .filter((r) => !needle || r.holderName.toLowerCase().includes(needle) || r.city.toLowerCase().includes(needle) || r.last4.includes(needle))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [s.reports, q, kind, city, reportKind]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-wine/40" />
          <input className="input-base !ps-9" placeholder={t('searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input-base !w-auto" value={reportKind} onChange={(e) => setReportKind(e.target.value as typeof reportKind)}>
          <option value="all">{t('allStatuses')}</option>
          <option value="lost">{t('lost')}</option>
          <option value="found">{t('found')}</option>
        </select>
        <select className="input-base !w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="all">{t('allTypes')}</option>
          {(['passport', 'national_id', 'driving_license'] as DocKind[]).map((k) => (
            <option key={k} value={k}>{ts(k)}</option>
          ))}
        </select>
        <select className="input-base !w-auto" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="all">{t('allCities')}</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>{ts(c)}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 && (
        <div className="card-base grid place-items-center p-10 text-wine/50">
          <LayoutGrid size={28} className="mb-2" />
          <p className="text-sm font-semibold">{t('noResults')}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((r, i) => (
          <button
            key={r.id}
            onClick={() => onOpen(r)}
            className={`card-base group animate-rise p-5 text-start transition hover:-translate-y-0.5 hover:shadow-lift ${i % 5 === 0 ? 'sm:col-span-2' : ''}`}
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${r.reportKind === 'lost' ? 'bg-burgundy text-white' : 'bg-gold text-wine'}`}>
                {r.reportKind === 'lost' ? t('lost') : t('found')}
              </span>
              <KindPill kind={r.kind} />
              <StatusPill status={r.status} />
            </div>
            <h3 className="mb-1 flex items-center gap-2 text-base font-bold text-wine">
              <FileText size={16} className="text-burgundy" />
              {r.holderName}
            </h3>
            <p className="text-xs text-wine/50">
              {t('last4')}: ••{r.last4.slice(2)} · {t('reportedBy')} {r.createdBy}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-wine/60">
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} className="text-burgundy" />
                {ts(r.city)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} className="text-burgundy" />
                {r.date}
              </span>
            </div>
            {r.notes && i % 5 === 0 && <p className="mt-3 line-clamp-2 rounded-lg bg-cream p-2 text-xs text-wine/60">{r.notes}</p>}
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-burgundy opacity-0 transition group-hover:opacity-100">
              {t('viewDetails')}
            </span>
          </button>
        ))}
      </div>

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-wine/40">
        <Info size={12} />
        {t('seedNote')}
      </p>
    </section>
  );
}
