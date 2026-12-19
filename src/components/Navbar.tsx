import { useEffect, useRef, useState } from 'react';
import { Bell, Languages, ShieldCheck, LogOut, LogIn, Grid2X2, FilePlus2, Map, Trophy, LayoutDashboard } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState, signIn, signOut, setDemoAdmin, markNotificationsRead, resetAll } from '@/services/store';
import type { View } from '@/types';

/** Top navigation bar: brand, bilingual toggle, notification bell, auth. */
export function Navbar({ view, setView }: { view: View; setView: (v: View) => void }) {
  const { t, lang, toggle } = useLang();
  const s = useAppState();
  const [openBell, setOpenBell] = useState(false);
  const [openAuth, setOpenAuth] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const bellRef = useRef<HTMLDivElement>(null);

  const unread = s.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setOpenBell(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const navItems: { key: View; icon: typeof Grid2X2; label: string }[] = [
    { key: 'grid', icon: Grid2X2, label: t('navBrowse') },
    { key: 'report', icon: FilePlus2, label: t('navReport') },
    { key: 'map', icon: Map, label: t('navMap') },
    { key: 'leaderboard', icon: Trophy, label: t('navLeaderboard') },
    { key: 'admin', icon: LayoutDashboard, label: t('navAdmin') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <button className="flex items-center gap-2.5" onClick={() => setView('grid')}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-burgundy text-white shadow-card">
            <ShieldCheck size={22} />
          </span>
          <span className="text-start leading-tight">
            <span className="block text-sm font-bold text-burgundy sm:text-base">{t('appTitle')}</span>
            <span className="block text-[11px] text-wine/50">{t('appTagline')}</span>
          </span>
        </button>

        <nav className="order-3 flex w-full flex-wrap items-center gap-1 sm:order-none sm:ms-auto sm:w-auto">
          {navItems.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setView(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                view === key ? 'bg-burgundy text-white shadow-card' : 'text-wine/70 hover:bg-burgundy-wash hover:text-burgundy'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2 sm:ms-0">
          {/* Bilingual switch */}
          <button
            onClick={toggle}
            className="rounded-lg border border-sand bg-card px-3 py-1.5 text-xs font-bold text-burgundy transition hover:border-burgundy/40"
            aria-label="Switch language"
          >
            <span className="inline-flex items-center gap-1.5">
              <Languages size={14} />
              {t('languageSwitch')}
            </span>
          </button>

          {/* Notification bell */}
          <div className="relative" ref={bellRef}>
            <button
              onClick={() => {
                setOpenBell((o) => !o);
                if (!openBell && unread > 0) markNotificationsRead();
              }}
              className="relative grid h-9 w-9 place-items-center rounded-lg border border-sand bg-card text-burgundy transition hover:border-burgundy/40"
              aria-label={t('notifications')}
            >
              <Bell size={17} />
              {unread > 0 && (
                <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-wine">
                  {unread}
                </span>
              )}
            </button>
            {openBell && (
              <div className="absolute end-0 mt-2 w-80 rounded-2xl border border-sand bg-card p-2 shadow-lift">
                <p className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-wine/50">{t('notifications')}</p>
                {s.notifications.length === 0 && <p className="px-2 py-4 text-sm text-wine/50">{t('noNotifications')}</p>}
                <ul className="max-h-72 space-y-1 overflow-auto">
                  {s.notifications.map((n) => (
                    <li key={n.id} className="rounded-xl p-2 transition hover:bg-cream">
                      <p className="text-sm font-semibold text-wine">{n.title[lang]}</p>
                      <p className="text-xs text-wine/60">{n.body[lang]}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Auth area */}
          {s.session || s.demoAdmin ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-wine/60 md:block">
                {t('signedInAs')}{' '}
                <b className="text-burgundy">
                  {s.demoAdmin ? t('demoAdmin') : s.users.find((u) => u.username === s.session)?.name[lang] ?? s.session}
                </b>
              </span>
              {s.demoAdmin && s.session !== 'admin' && (
                <button className="btn-outline !px-3 !py-1.5 !text-xs" onClick={() => signOut()}>
                  {t('signOut')}
                </button>
              )}
              {!s.demoAdmin && (
                <button className="btn-outline !px-3 !py-1.5 !text-xs" onClick={() => signOut()}>
                  <LogOut size={14} />
                  {t('signOut')}
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <button className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => setOpenAuth((o) => !o)}>
                <LogIn size={14} />
                {t('signIn')}
              </button>
              {openAuth && (
                <div className="absolute end-0 z-50 mt-2 w-72 rounded-2xl border border-sand bg-card p-4 shadow-lift">
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (signIn(username, password)) {
                        setOpenAuth(false);
                        setError('');
                      } else setError(t('invalidCredentials'));
                    }}
                  >
                    <input className="input-base" placeholder={t('username')} value={username} onChange={(e) => setUsername(e.target.value)} />
                    <input className="input-base" type="password" placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} />
                    {error && <p className="text-xs font-semibold text-danger">{error}</p>}
                    <button className="btn-primary w-full" type="submit">
                      {t('signIn')}
                    </button>
                    <button
                      type="button"
                      className="btn-outline w-full"
                      onClick={() => {
                        setDemoAdmin(true);
                        setOpenAuth(false);
                        setView('admin');
                      }}
                    >
                      <ShieldCheck size={14} />
                      {t('demoAdmin')}
                    </button>
                    <p className="text-center text-[11px] text-wine/40">{t('demoHint')}</p>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {/* Demo admin banner */}
      {s.demoAdmin && (
        <div className="bg-gold-wash border-t border-gold/30 px-4 py-1.5 text-center text-xs font-semibold text-gold-dark">
          {t('demoAdminOn')} — {t('seedNote')}{' '}
          <button className="underline" onClick={() => { resetAll(); setView('grid'); }}>
            reset
          </button>
        </div>
      )}
    </header>
  );
}

export function StatusPill({ status }: { status: string }) {
  const { ts } = useLang();
  const styles: Record<string, string> = {
    open: 'bg-success/10 text-success',
    claimed: 'bg-warning/10 text-warning',
    chat: 'bg-burgundy-wash text-burgundy',
    otp_sent: 'bg-gold-wash text-gold-dark',
    resolved: 'bg-wine/10 text-wine',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${styles[status] ?? 'bg-sand text-wine'}`}>
      {ts(status)}
    </span>
  );
}

export function KindPill({ kind }: { kind: string }) {
  const { ts } = useLang();
  return (
    <span className="inline-flex items-center rounded-full border border-sand bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-wine/70">
      {ts(kind)}
    </span>
  );
}

export function MatchBadge({ score }: { score: number }) {
  const { t } = useLang();
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gold-wash px-2.5 py-0.5 text-[11px] font-bold text-gold-dark ring-1 ring-gold/40">
      {t('matchScore')}: {score}%
    </span>
  );
}
