/**
 * Shared domain types for the Smart Lost & Found System.
 */

export type Lang = 'en' | 'ar';

/** Top-level navigation views. */
export type View = 'grid' | 'report' | 'map' | 'leaderboard' | 'admin' | 'detail';

export type DocKind = 'passport' | 'national_id' | 'driving_license';

export type ReportKind = 'lost' | 'found';

export type DocStatus = 'open' | 'claimed' | 'chat' | 'otp_sent' | 'resolved';

export interface AppUser {
  id: string;
  username: string;
  name: { en: string; ar: string };
  isAdmin: boolean;
  /** Civic Trust Points accumulated through verified handovers. */
  trustPoints: number;
  /** Number of successfully resolved handovers. */
  resolvedCount: number;
}

/** A reported lost or found document. */
export interface DocReport {
  id: string;
  kind: DocKind;
  reportKind: ReportKind;
  /** Holder full name as printed on the document. */
  holderName: string;
  /** Last 4 digits of the document number (privacy-protected). */
  last4: string;
  city: string;
  date: string; // ISO yyyy-mm-dd
  /** Hidden question the finder sets; claimant must answer to unlock chat. */
  securityQuestion: string;
  securityAnswer: string;
  /** Data-URL image after the AI redaction studio. Null if none provided. */
  image: string | null;
  notes: string;
  status: DocStatus;
  /** Report id of the paired found/lost report when matched & claimed. */
  pairedWith: string | null;
  /** 4-digit OTP generated when a claim is approved; verified at handover. */
  handoverOtp: string | null;
  /** Civic points awarded when resolved. */
  trustAwarded: number;
  createdBy: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  reportId: string;
  sender: 'reporter' | 'claimer';
  text: string;
  at: number;
}

export interface ClaimAttempt {
  id: string;
  reportId: string;
  claimant: string;
  /** Answer to the finder's security question. */
  answer: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
}

export type NotificationKind = 'match' | 'claim' | 'chat' | 'otp' | 'resolved' | 'system';

export interface Notification {
  id: string;
  kind: NotificationKind;
  title: { en: string; ar: string };
  body: { en: string; ar: string };
  at: number;
  read: boolean;
}

export interface MatchResult {
  lostId: string;
  foundId: string;
  /** 0-100 weighted score: type 40 / name 30 / city 20 / last4 10. */
  score: number;
}

/** The persisted root of the app database. */
export interface AppState {
  users: AppUser[];
  reports: DocReport[];
  messages: ChatMessage[];
  claims: ClaimAttempt[];
  notifications: Notification[];
  matches: MatchResult[];
  /** Currently signed-in username, or null. */
  session: string | null;
  /** When true, the app is in the one-click Demo Admin Mode. */
  demoAdmin: boolean;
  lang: Lang;
}
