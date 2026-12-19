import type { Lang } from '@/types';

/**
 * Bilingual dictionary. Keys are stable English identifiers; every visible
 * string in the UI resolves through `t()`.
 */
export const dict = {
  appTitle: { en: 'Smart Lost & Found System', ar: 'نظام المفقودات والوثائق الذكي' },
  appTagline: {
    en: 'Reuniting people with their documents — securely and smartly',
    ar: 'نعيد وثائقكم إلى أصحابها — بأمان وذكاء',
  },
  navBrowse: { en: 'Browse', ar: 'الاستعراض' },
  navReport: { en: 'Report', ar: 'الإبلاغ' },
  navMap: { en: 'Hotspot Map', ar: 'خريطة النقاط' },
  navLeaderboard: { en: 'Leaderboard', ar: 'لوحة الشرف' },
  navAdmin: { en: 'Admin', ar: 'الإدارة' },
  notifications: { en: 'Notifications', ar: 'الإشعارات' },
  noNotifications: { en: 'No notifications yet', ar: 'لا توجد إشعارات بعد' },
  markAllRead: { en: 'Mark all read', ar: 'تعليم الكل كمقروء' },
  unread: { en: 'unread', ar: 'غير مقروءة' },

  signIn: { en: 'Sign in', ar: 'تسجيل الدخول' },
  signOut: { en: 'Sign out', ar: 'تسجيل الخروج' },
  username: { en: 'Username', ar: 'اسم المستخدم' },
  password: { en: 'Password', ar: 'كلمة المرور' },
  demoAdmin: { en: 'Demo Admin Mode', ar: 'وضع المدير التجريبي' },
  demoAdminOn: { en: 'Demo Admin: ON', ar: 'المدير التجريبي: مفعّل' },
  signedInAs: { en: 'Signed in as', ar: 'مسجّل الدخول باسم' },
  demoHint: {
    en: 'Demo accounts: user / user123 · admin / admin123',
    ar: 'حسابات تجريبية: user / user123 · admin / admin123',
  },
  invalidCredentials: { en: 'Invalid username or password', ar: 'اسم المستخدم أو كلمة المرور غير صحيحة' },

  viewGrid: { en: 'Grid', ar: 'شبكة' },
  viewMap: { en: 'Map', ar: 'خريطة' },
  searchPlaceholder: { en: 'Search name, city, type…', ar: 'ابحث بالاسم أو المدينة أو النوع…' },
  allTypes: { en: 'All types', ar: 'كل الأنواع' },
  allCities: { en: 'All cities', ar: 'كل المدن' },
  allStatuses: { en: 'All statuses', ar: 'كل الحالات' },
  lost: { en: 'Lost', ar: 'مفقود' },
  found: { en: 'Found', ar: 'موجود' },
  passport: { en: 'Passport', ar: 'جواز سفر' },
  national_id: { en: 'National ID', ar: 'بطاقة الرقم القومي' },
  driving_license: { en: 'Driving License', ar: 'رخصة قيادة' },
  open: { en: 'Open', ar: 'مفتوح' },
  claimed: { en: 'Claimed', ar: 'تمت المطالبة' },
  chat: { en: 'In chat', ar: 'قيد المحادثة' },
  otp_sent: { en: 'OTP sent', ar: 'تم إرسال الرمز' },
  resolved: { en: 'Resolved', ar: 'تم التسليم' },
  holder: { en: 'Holder', ar: 'صاحب الوثيقة' },
  last4: { en: 'Last 4 digits', ar: 'آخر ٤ أرقام' },
  city: { en: 'City', ar: 'المدينة' },
  date: { en: 'Date', ar: 'التاريخ' },
  cairo: { en: 'Cairo', ar: 'القاهرة' },
  giza: { en: 'Giza', ar: 'الجيزة' },
  alexandria: { en: 'Alexandria', ar: 'الإسكندرية' },
  luxor: { en: 'Luxor', ar: 'الأقصر' },
  aswan: { en: 'Aswan', ar: 'أسوان' },
  mansoura: { en: 'Mansoura', ar: 'المنصورة' },
  noResults: { en: 'No documents match your filters', ar: 'لا توجد وثائق مطابقة لعوامل التصفية' },
  viewDetails: { en: 'View details', ar: 'عرض التفاصيل' },
  reportedBy: { en: 'Reported by', ar: 'أبلغ عنها' },

  reportTitle: { en: 'Report a Document', ar: 'الإبلاغ عن وثيقة' },
  reportSubtitle: {
    en: 'Lost your papers, or found someone else’s? Start here.',
    ar: 'فقدت وثائقك، أو عثرت على وثائق لغيرك؟ ابدأ من هنا.',
  },
  iLost: { en: 'I lost a document', ar: 'فقدت وثيقة' },
  iFound: { en: 'I found a document', ar: 'عثرت على وثيقة' },
  docType: { en: 'Document type', ar: 'نوع الوثيقة' },
  holderName: { en: 'Holder full name', ar: 'اسم صاحب الوثيقة كاملاً' },
  cityLabel: { en: 'City', ar: 'المدينة' },
  dateLabel: { en: 'Date lost / found', ar: 'تاريخ الفقد / العثور' },
  securityQuestion: { en: 'Security question (hidden from public)', ar: 'السؤال السري (مخفي عن العام)' },
  securityAnswer: { en: 'Security answer', ar: 'إجابة السؤال السري' },
  notes: { en: 'Additional notes', ar: 'ملاحظات إضافية' },
  uploadImage: { en: 'Upload document image', ar: 'تحميل صورة الوثيقة' },
  openRedaction: { en: 'Open AI Privacy Studio', ar: 'فتح استوديو الخصوصية الذكي' },
  redactionStudio: { en: 'AI Privacy Redaction Studio', ar: 'استوديو التمويه الذكي للخصوصية' },
  redactionHint: {
    en: 'Drag to draw blur boxes over sensitive areas. Adjust or remove them before saving.',
    ar: 'اسحب لرسم مربعات تمويه فوق المناطق الحساسة. عدّلها أو احذفها قبل الحفظ.',
  },
  addBox: { en: 'Add blur box', ar: 'إضافة مربع تمويه' },
  clearBoxes: { en: 'Clear all', ar: 'مسح الكل' },
  saveImage: { en: 'Save protected image', ar: 'حفظ الصورة المحمية' },
  aiProtected: { en: 'AI PRIVACY PROTECTED', ar: 'محمية بخصوصية ذكية' },
  submitReport: { en: 'Submit report', ar: 'إرسال الإبلاغ' },
  reportSubmitted: { en: 'Report submitted successfully', ar: 'تم إرسال الإبلاغ بنجاح' },
  imageProtectedNote: {
    en: 'Saved image is stamped “AI Privacy Protected”.',
    ar: 'الصورة المحفوظة مختومة بـ «محمية بخصوصية ذكية».',
  },
  fillRequired: { en: 'Please fill in all required fields', ar: 'يرجى إكمال جميع الحقول المطلوبة' },

  matchAlertTitle: { en: 'Potential match detected!', ar: 'تم اكتشاف تطابق محتمل!' },
  matchAlertBody: {
    en: 'A matching report was found for your submission.',
    ar: 'تم العثور على إبلاغ مطابق لما أرسلته.',
  },
  matchScore: { en: 'Match score', ar: 'نسبة التطابق' },

  claim: { en: 'Claim this document', ar: 'المطالبة بهذه الوثيقة' },
  claimTitle: { en: 'Verify your identity', ar: 'تحقق من هويتك' },
  claimHint: {
    en: 'Answer the finder’s security question to unlock the secure chat.',
    ar: 'أجب على السؤال السري لمالك الإبلاغ لفتح المحادثة الآمنة.',
  },
  yourAnswer: { en: 'Your answer', ar: 'إجابتك' },
  submitAnswer: { en: 'Unlock secure chat', ar: 'فتح المحادثة الآمنة' },
  wrongAnswer: { en: 'Incorrect answer — try again', ar: 'إجابة خاطئة — حاول مرة أخرى' },
  correctAnswer: { en: 'Verified! Secure chat unlocked', ar: 'تم التحقق! فُتحت المحادثة الآمنة' },
  secureChat: { en: 'Secure Chat', ar: 'المحادثة الآمنة' },
  chatPlaceholder: { en: 'Write a message…', ar: 'اكتب رسالة…' },
  send: { en: 'Send', ar: 'إرسال' },
  chatLocked: { en: 'Chat unlocks after identity verification', ar: 'تُفتح المحادثة بعد التحقق من الهوية' },
  handoverTitle: { en: 'Physical handover', ar: 'التسليم الفعلي' },
  handoverHint: {
    en: 'Meet in person. The reporter shares a 4-digit code; enter it to close the case.',
    ar: 'تقابلوا شخصياً. يشارك مالك الإبلاغ رمزاً من ٤ أرقام؛ أدخله لإغلاق الحالة.',
  },
  enterOtp: { en: 'Enter 4-digit handover code', ar: 'أدخل رمز التسليم المكوّن من ٤ أرقام' },
  confirmHandover: { en: 'Confirm handover', ar: 'تأكيد التسليم' },
  wrongOtp: { en: 'Incorrect code — check with the reporter', ar: 'رمز خاطئ — تأكد من مالك الإبلاغ' },
  handoverDone: {
    en: 'Handover confirmed. Civic Trust Points awarded!',
    ar: 'تم تأكيد التسليم. حصلت على نقاط الثقة المدنية!',
  },
  showOtpToReporter: { en: 'Your handover code (share at meeting):', ar: 'رمز التسليم الخاص بك (شاركه عند اللقاء):' },
  trustPoints: { en: 'Civic Trust Points', ar: 'نقاط الثقة المدنية' },

  leaderboardTitle: { en: 'Civic Leaderboard', ar: 'لوحة الشرف المدنية' },
  leaderboardSubtitle: {
    en: 'Community members who reunited the most documents',
    ar: 'أعضاء المجتمع الذين أعادوا أكبر عدد من الوثائق',
  },
  badgeHelper: { en: ' Helping Hand', ar: ' اليد المساندة' },
  badgeGuardian: { en: ' Doc Guardian', ar: ' حارس الوثائق' },
  badgeHero: { en: ' Civic Hero', ar: ' بطل مدني' },
  resolvedCases: { en: 'Resolved cases', ar: 'حالات محلولة' },

  adminTitle: { en: 'Admin Analytics & Moderation', ar: 'تحليلات وإشراف الإدارة' },
  adminSubtitle: {
    en: 'Monitor platform health and moderate reports',
    ar: 'راقب أداء المنصة وأشرِف على الإبلاغات',
  },
  totalReports: { en: 'Total reports', ar: 'إجمالي الإبلاغات' },
  openReports: { en: 'Open reports', ar: 'إبلاغات مفتوحة' },
  resolvedReports: { en: 'Resolved reports', ar: 'إبلاغات محلولة' },
  avgMatchScore: { en: 'Avg match score', ar: 'متوسط التطابق' },
  reportsByCity: { en: 'Reports by city', ar: 'الإبلاغات حسب المدينة' },
  reportsByType: { en: 'Reports by type', ar: 'الإبلاغات حسب النوع' },
  moderation: { en: 'Moderation queue', ar: 'قائمة الإشراف' },
  removeReport: { en: 'Remove', ar: 'إزالة' },
  removedReport: { en: 'Report removed', ar: 'تمت إزالة الإبلاغ' },
  adminOnly: { en: 'Admin access only — enable Demo Admin Mode', ar: 'للمدير فقط — فعّل وضع المدير التجريبي' },

  mapTitle: { en: 'City Hotspot Map', ar: 'خريطة النقاط الساخنة' },
  mapSubtitle: {
    en: 'Bubble size reflects report volume per city',
    ar: 'حجم الدائرة يعكس عدد الإبلاغات في كل مدينة',
  },
  reportsCount: { en: 'reports', ar: 'إبلاغات' },

  details: { en: 'Details', ar: 'التفاصيل' },
  close: { en: 'Close', ar: 'إغلاق' },
  status: { en: 'Status', ar: 'الحالة' },
  languageSwitch: { en: 'العربية | EN', ar: 'العربية | EN' },
  backToGrid: { en: 'Back to listings', ar: 'العودة إلى القائمة' },
  imageHidden: {
    en: 'Image hidden — protected by AI redaction',
    ar: 'الصورة مخفية — محمية بالتمويه الذكي',
  },
  revealedImage: { en: 'Protected image (redacted)', ar: 'الصورة المحمية (مموهة)' },
  claimClosed: { en: 'A claim is in progress for this document', ar: 'توجد مطالبة جارية على هذه الوثيقة' },
  yourReport: { en: 'Your report', ar: 'إبلاغك' },
  pendingClaim: { en: 'Pending claim review', ar: 'مطالبة بانتظار المراجعة' },
  approve: { en: 'Approve', ar: 'قبول' },
  reject: { en: 'Reject', ar: 'رفض' },
  claimApproved: { en: 'Claim approved — chat opened', ar: 'تمت الموافقة — فُتحت المحادثة' },
  claimRejected: { en: 'Claim rejected', ar: 'تم رفض المطالبة' },
  noClaims: { en: 'No claims yet', ar: 'لا توجد مطالبات بعد' },
  claimsLabel: { en: 'Claims', ar: 'المطالبات' },
  answersPending: { en: 'Awaiting your review', ar: 'بانتظار مراجعتك' },
  otpSentNotif: {
    en: 'Claim approved. Use the 4-digit code at handover.',
    ar: 'تمت الموافقة على المطالبة. استخدم رمز الـ ٤ أرقام عند التسليم.',
  },
  resolvedNotif: {
    en: 'Case resolved. Trust points awarded to both sides.',
    ar: 'أُغلقت الحالة. مُنحت نقاط الثقة للطرفين.',
  },
  seedNote: {
    en: 'Demo data resets from Settings if needed.',
    ar: 'يمكن إعادة ضبط البيانات التجريبية من الإعدادات عند الحاجة.',
  },
} as const;

export type DictKey = keyof typeof dict;

/** Translate a key for the active language. */
export function t(key: DictKey, lang: Lang): string {
  return dict[key][lang];
}

/** Translate a dynamic label (doc kinds, cities, statuses) if present. */
export function tSoft(key: string, lang: Lang): string {
  const entry = (dict as Record<string, { en: string; ar: string } | undefined>)[key];
  return entry ? entry[lang] : key;
}
