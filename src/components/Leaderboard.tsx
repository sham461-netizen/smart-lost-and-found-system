import { useMemo } from 'react';
import { Trophy, Medal, ShieldCheck, Award } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState } from '@/services/store';

/**
 * Civic Leaderboard — ranks users by Civic Trust Points and resolved
 * handovers, awarding badge tiers at thresholds.
 */
export function Leaderboard() {
  const { t, lang } = useLang();
  const s = useAppState();

  const ranked = useMemo(() => [...s.users].sort((a, b) => b.trustPoints - a.trustPoints), [s.users]);

  function badge(points: number) {
    if (points >= 300) return { label: t('badgeHero'), icon: Trophy };
    if (points >= 150) return { label: t('badgeGuardian'), icon: ShieldCheck };
    return { label: t('badgeHelper'), icon: Award };
  }

  const medals = ['text-gold-dark', 'text-wine/60', 'text-amber-700'];

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <div className="text-center">
        <h1 className="flex items-center justify-center gap-2 text-2xl font-extrabold text-burgundy">
          <Trophy size={24} className="text-gold-dark" />
          {t('leaderboardTitle')}
        </h1>
        <p className="mt-1 text-sm text-wine/60">{t('leaderboardSubtitle')}</p>
      </div>

      <ul className="space-y-3">
        {ranked.map((u, i) => {
          const b = badge(u.trustPoints);
          const Icon = b.icon;
          return (
            <li
              key={u.id}
              className={`card-base animate-rise flex items-center gap-4 p-4 ${i === 0 ? 'border-gold/50 bg-gold-wash/50' : ''}`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream font-extrabold ${medals[i] ?? 'text-wine/40'}`}>
                {i < 3 ? <Medal size={18} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-wine">{u.name[lang]}</p>
                <p className="text-xs text-wine/50">
                  {t('resolvedCases')}: {u.resolvedCount}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-wash px-3 py-1 text-xs font-bold text-burgundy">
                <Icon size={13} className="text-gold-dark" />
                {b.label}
              </span>
              <span className="text-lg font-extrabold text-gold-dark">{u.trustPoints}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
