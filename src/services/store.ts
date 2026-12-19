import { useSyncExternalStore } from 'react';
import type { AppState, Lang } from '@/types';
import { seedState, uid } from './seed';

const STORAGE_KEY = 'slfs_state_v1';

let state: AppState = load();
const listeners = new Set<() => void>();

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AppState;
  } catch {
    /* corrupted storage — reseed below */
  }
  const lang: Lang = navigator.language.startsWith('ar') ? 'ar' : 'en';
  const fresh = seedState(lang);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* storage unavailable — run in-memory */
  }
  return fresh;
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota exceeded — state stays in memory */
  }
}

function emit() {
  for (const l of listeners) l();
}

/** Subscribe to store changes (React useSyncExternalStore). */
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getState(): AppState {
  return state;
}

/** Immutable update + persist + notify. */
export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  persist();
  emit();
}

/** React hook: the whole app state, re-rendering on every change. */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState);
}

/* ---------- Domain actions ---------- */

export function setLang(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  setState({ lang });
}

export function signIn(username: string, password: string): boolean {
  const ok = (username === 'user' && password === 'user123') || (username === 'admin' && password === 'admin123');
  if (ok) setState({ session: username });
  return ok;
}

export function signOut() {
  setState({ session: null });
}

export function setDemoAdmin(on: boolean) {
  setState({ demoAdmin: on });
}

export function pushNotification(n: Omit<AppState['notifications'][number], 'id' | 'at' | 'read'>) {
  setState((s) => ({
    notifications: [{ ...n, id: uid('n'), at: Date.now(), read: false }, ...s.notifications],
  }));
}

/** Reset everything back to the original seed (used by Settings / reset). */
export function resetAll() {
  const lang = state.lang;
  state = seedState(lang);
  persist();
  emit();
}

export function markNotificationsRead() {
  setState((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
}
