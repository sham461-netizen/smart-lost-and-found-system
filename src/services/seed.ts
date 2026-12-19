import type { AppState, DocKind, DocReport, Notification, AppUser } from '@/types';

/** Deterministic id helper (no crypto dependency needed). */
export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** All Egyptian cities used by seed data & filters. */
export const CITIES = ['cairo', 'giza', 'alexandria', 'luxor', 'aswan', 'mansoura'] as const;

const now = Date.now();
const day = 86400000;

/**
 * 8 realistic seeded records: passports, national IDs and driving licenses
 * across Cairo, Giza and Alexandria (plus a couple more cities for the map).
 */
export function seedReports(): DocReport[] {
  const mk = (
    n: number,
    kind: DocKind,
    reportKind: DocReport['reportKind'],
    holderName: string,
    last4: string,
    city: string,
    daysAgo: number,
    status: DocReport['status'],
    createdBy: string,
    notes: string,
  ): DocReport => ({
    id: `seed_${n}`,
    kind,
    reportKind,
    holderName,
    last4,
    city,
    date: new Date(now - daysAgo * day).toISOString().slice(0, 10),
    securityQuestion: '',
    securityAnswer: '',
    image: null,
    notes,
    status,
    pairedWith: null,
    handoverOtp: null,
    trustAwarded: status === 'resolved' ? 50 : 0,
    createdBy,
    createdAt: now - daysAgo * day,
  });

  return [
    mk(1, 'passport', 'lost', 'Ahmed Mahmoud Hassan', '4417', 'cairo', 2, 'open', 'user',
      'Lost near Tahrir metro station, black folder with blue stripes.'),
    mk(2, 'national_id', 'found', 'Fatma Abdel Rahman Saleh', '8823', 'giza', 1, 'open', 'admin',
      'Found on a Microbus seat heading to Dokki. Kept safely with me.'),
    mk(3, 'driving_license', 'lost', 'Mohamed Adel Ibrahim', '1092', 'alexandria', 4, 'open', 'user',
      'Lost somewhere between Sidi Gaber and the corniche.'),
    mk(4, 'passport', 'found', 'Sara Youssef Kamal', '7734', 'cairo', 3, 'open', 'admin',
      'Found inside a taxi from Heliopolis airport route. Handed to me by the driver.'),
    mk(5, 'national_id', 'lost', 'Khaled Samir Mostafa', '5560', 'giza', 6, 'open', 'user',
      'Lost at Attaba market on Friday afternoon.'),
    mk(6, 'driving_license', 'found', 'Nour El-Din Tarek Ali', '2215', 'alexandria', 5, 'open', 'admin',
      'Found at Miami beach parking area.'),
    mk(7, 'national_id', 'lost', 'Hala Mahmoud Farag', '9031', 'cairo', 8, 'resolved', 'user',
      'Reunited thanks to a match — thank you community!'),
    mk(8, 'passport', 'found', 'Youssef Hany Abdel Aziz', '6648', 'giza', 7, 'open', 'user',
      'Found near Giza pyramids ticket area.'),
  ];
}

export function seedUsers(): AppUser[] {
  return [
    { id: 'u_user', username: 'user', name: { en: 'Omar Citizen', ar: 'عمر المواطن' }, isAdmin: false, trustPoints: 120, resolvedCount: 2 },
    { id: 'u_admin', username: 'admin', name: { en: 'Admin Nadia', ar: 'المديرة نادية' }, isAdmin: true, trustPoints: 340, resolvedCount: 6 },
    { id: 'u_mona', username: 'mona', name: { en: 'Mona Sami', ar: 'منى سامي' }, isAdmin: false, trustPoints: 210, resolvedCount: 4 },
    { id: 'u_tarek', username: 'tarek', name: { en: 'Tarek Adel', ar: 'طارق عادل' }, isAdmin: false, trustPoints: 75, resolvedCount: 1 },
  ];
}

export function seedNotifications(): Notification[] {
  return [
    {
      id: 'n1', kind: 'system', read: false, at: now - 2 * 3600000,
      title: { en: 'Welcome to the platform', ar: 'أهلاً بك في المنصة' },
      body: {
        en: 'Report lost or found documents — our engine matches them automatically.',
        ar: 'أبلغ عن الوثائق المفقودة أو الموجودة — محركنا يطابقها تلقائياً.',
      },
    },
    {
      id: 'n2', kind: 'match', read: false, at: now - 1 * 3600000,
      title: { en: 'Potential match: 85%', ar: 'تطابق محتمل: ٨٥٪' },
      body: {
        en: 'A found National ID in Giza closely matches your lost report.',
        ar: 'بطاقة رقم قومي موجودة في الجيزة تطابق إبلاغك عن الفقد.',
      },
    },
  ];
}

/** Fresh full state with all seed collections. */
export function seedState(lang: AppState['lang']): AppState {
  return {
    users: seedUsers(),
    reports: seedReports(),
    messages: [],
    claims: [],
    notifications: seedNotifications(),
    matches: [
      { lostId: 'seed_5', foundId: 'seed_2', score: 62 },
      { lostId: 'seed_3', foundId: 'seed_6', score: 58 },
      { lostId: 'seed_7', foundId: 'seed_2', score: 74 },
    ],
    session: null,
    demoAdmin: false,
    lang,
  };
}
