import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Lang } from '@/types';
import { t as translate, tSoft, type DictKey } from '@/i18n';
import { useAppState, setLang as applyLang } from '@/services/store';

interface LangCtx {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  t: (key: DictKey) => string;
  ts: (key: string) => string;
  toggle: () => void;
}

const Ctx = createContext<LangCtx | null>(null);

/**
 * Provides bilingual translation + document direction to the whole app.
 * Wraps every view so text and layout flip instantly between AR/EN.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { lang } = useAppState();
  const value = useMemo<LangCtx>(
    () => ({
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      t: (key) => translate(key, lang),
      ts: (key) => tSoft(key, lang),
      toggle: () => applyLang(lang === 'ar' ? 'en' : 'ar'),
    }),
    [lang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang(): LangCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}
