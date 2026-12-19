import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { LanguageProvider, useLang } from '@/context/LanguageContext';
import { useAppState, setState, pushNotification } from '@/services/store';
import { findMatches } from '@/services/matchingEngine';
import { Navbar } from '@/components/Navbar';
import { BentoGrid } from '@/components/BentoGrid';
import { ReportForm } from '@/components/ReportForm';
import { DetailView } from '@/components/DetailView';
import { CityMap } from '@/components/CityMap';
import { Leaderboard } from '@/components/Leaderboard';
import { AdminDashboard } from '@/components/AdminDashboard';
import type { DocReport, MatchResult, View } from '@/types';

/** Gold match-alert banner shown after a submission produces matches. */
function MatchAlert({ matches, reports, onClose }: { matches: MatchResult[]; reports: DocReport[]; onClose: () => void }) {
  const { t } = useLang();
  const best = matches[0];
  const paired = reports.find((r) => r.id === (best.lostId ?? '') || r.id === best.foundId);
  return (
    <div className="mx-auto mt-4 max-w-3xl">
      <div className="animate-rise flex items-start gap-3 rounded-2xl border-2 border-gold bg-gold-wash p-4 shadow-card">
        <Sparkles size={20} className="mt-0.5 shrink-0 text-gold-dark" />
        <div className="flex-1">
          <p className="font-bold text-wine">{t('matchAlertTitle')}</p>
          <p className="text-sm text-wine/70">
            {t('matchAlertBody')} {paired ? `(${paired.holderName})` : ''} — {t('matchScore')}: <b>{best.score}%</b>
          </p>
        </div>
        <button onClick={onClose} className="text-wine/40 transition hover:text-wine" aria-label="close">
          <X size={18} />
        </button>
      </div>
    </div>
  );
}

function Shell() {
  const s = useAppState();
  const { ts } = useLang();
  const [view, setView] = useState<View>('grid');
  const [selected, setSelected] = useState<DocReport | null>(null);
  const [alertMatches, setAlertMatches] = useState<MatchResult[] | null>(null);

  /** Submit a report: store it, run the matching engine, notify. */
  function submitReport(report: DocReport) {
    const matches = findMatches(report, s.reports);
    setState((st) => ({
      reports: [report, ...st.reports],
      matches: [...matches, ...st.matches].slice(0, 50),
      session: st.session ?? 'user',
    }));
    for (const m of matches.slice(0, 3)) {
      pushNotification({
        kind: 'match',
        title: { en: `Potential match: ${m.score}%`, ar: `تطابق محتمل: ${m.score}٪` },
        body: {
          en: 'A matching lost/found pair was detected by the smart engine.',
          ar: 'اكتشف المحرك الذكي زوجاً متطابقاً من الإبلاغات.',
        },
      });
    }
    setAlertMatches(matches.length ? matches : null);
    setView('grid');
  }

  function openReport(r: DocReport) {
    setSelected(r);
    setView('detail');
  }

  return (
    <div className="min-h-screen">
      <Navbar view={view} setView={(v) => { setView(v); setSelected(null); }} />

      <main className="mx-auto max-w-7xl px-4 py-6">
        {alertMatches && <MatchAlert matches={alertMatches} reports={s.reports} onClose={() => setAlertMatches(null)} />}

        {view === 'grid' && <BentoGrid onOpen={openReport} />}
        {view === 'report' && <ReportForm onSubmitted={submitReport} />}
        {view === 'map' && (
          <CityMap
            onPickCity={() => {
              setView('grid');
            }}
          />
        )}
        {view === 'leaderboard' && <Leaderboard />}
        {view === 'admin' && <AdminDashboard />}
        {view === 'detail' && selected && (
          <DetailView
            report={selected}
            onBack={() => {
              setSelected(null);
              setView('grid');
            }}
          />
        )}
      </main>

      <footer className="border-t border-sand py-6 text-center text-xs text-wine/40">
        {ts('appTitle')} — {s.lang === 'ar' ? 'مشروع تعليمي تجريبي' : 'Educational demo project'} · {new Date().getFullYear()}
      </footer>
    </div>
  );
}

/** Root: wires the bilingual provider around the app shell. */
export default function App() {
  return (
    <LanguageProvider>
      <Shell />
    </LanguageProvider>
  );
}
