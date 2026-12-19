import { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState } from '@/services/store';
import { CITIES } from '@/services/seed';

/**
 * Interactive city hotspot map. A stylized Egypt outline with proportional
 * bubbles positioned per city; clicking a bubble filters into the grid.
 * Bubble size reflects report volume per city.
 */
const POSITIONS: Record<string, { x: number; y: number }> = {
  alexandria: { x: 22, y: 22 },
  cairo: { x: 42, y: 42 },
  giza: { x: 33, y: 47 },
  mansoura: { x: 52, y: 22 },
  luxor: { x: 62, y: 74 },
  aswan: { x: 68, y: 90 },
};

export function CityMap({ onPickCity }: { onPickCity: (city: string) => void }) {
  const { t, ts } = useLang();
  const s = useAppState();

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const city of CITIES) c[city] = 0;
    for (const r of s.reports) c[r.city] = (c[r.city] ?? 0) + 1;
    return c;
  }, [s.reports]);

  const max = Math.max(1, ...Object.values(counts));

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <div className="text-center">
        <h1 className="text-2xl font-extrabold text-burgundy">{t('mapTitle')}</h1>
        <p className="mt-1 text-sm text-wine/60">{t('mapSubtitle')}</p>
      </div>

      <div className="card-base relative h-[480px] overflow-hidden bg-gradient-to-b from-cream to-burgundy-wash/40">
        {/* Nile ribbon (decorative) */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M60 0 C 55 20, 45 35, 47 50 C 49 65, 58 80, 63 100" fill="none" stroke="#8A2B4022" strokeWidth="6" strokeLinecap="round" />
          <path d="M60 0 C 55 20, 45 35, 47 50 C 49 65, 58 80, 63 100" fill="none" stroke="#6B1D2F15" strokeWidth="2" />
        </svg>

        {CITIES.map((city) => {
          const pos = POSITIONS[city];
          const n = counts[city];
          const size = 34 + (n / max) * 46;
          return (
            <button
              key={city}
              onClick={() => onPickCity(city)}
              className="group absolute -translate-x-1/2 -translate-y-1/2 transition hover:z-10"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              title={`${ts(city)} — ${n} ${t('reportsCount')}`}
            >
              <span
                className={`grid place-items-center rounded-full font-bold transition group-hover:scale-110 ${
                  n / max > 0.66 ? 'bg-burgundy text-white animate-pulse-ring' : n > 0 ? 'bg-gold/90 text-wine' : 'bg-sand text-wine/50'
                }`}
                style={{ width: size, height: size, fontSize: size * 0.3 }}
              >
                {n}
              </span>
              <span className="mt-1 block whitespace-nowrap text-xs font-bold text-wine/70">
                <MapPin size={11} className="inline text-burgundy" /> {ts(city)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
