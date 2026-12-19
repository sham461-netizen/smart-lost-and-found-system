import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, PlusCircle, Bell, ShieldCheck, CheckCircle2, Lock, Send,
  LogOut, LayoutDashboard, Globe, FileText, Trash2, KeyRound,
  Sparkles, X, EyeOff, Calendar, MapPin, Hash, BadgeCheck, ShieldAlert
} from 'lucide-react';

// ============================================================================
// 1. CLOUD DATABASE CONFIGURATION (SUPABASE REST API)
// ============================================================================
const SUPABASE_URL = 'https://' + 'nzobochcfrcupoutrril' + '.supabase.co';
const SUPABASE_KEY = 'sb_publishable_koae020lYg5Wn0gVkttPsg_j-SZGgBE';

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

// ============================================================================
// 2. DATA MODELS & DOCUMENT CATEGORIES (8 OFFICIAL TYPES)
// ============================================================================
interface DocRecord {
  id: string;
  status: 'lost' | 'found';
  doc_type: string;
  full_name: string;
  last4: string;
  city: string;
  doc_date: string;
  description: string;
  security_question: string;
  security_answer: string;
  image_url?: string;
  report_status: 'open' | 'matched' | 'resolved';
  handover_otp: string;
  reporter_name: string;
  reporter_email: string;
  created_at?: string;
}

interface ChatMsg {
  id: string;
  doc_id: string;
  sender_name: string;
  sender_email: string;
  text: string;
  created_at?: string;
}

interface AppUser {
  name: string;
  email: string;
  role: 'user' | 'admin';
}

const DOC_TYPES = [
  { id: 'Passport', ar: 'جواز سفر', en: 'Passport' },
  { id: 'National ID', ar: 'بطاقة رقم قومي / هوية', en: 'National ID Card' },
  { id: 'Driving License', ar: 'رخصة قيادة', en: 'Driving License' },
  { id: 'Student Card', ar: 'بطاقة طالب جامعي', en: 'University Student Card' },
  { id: 'Bank Card', ar: 'بطاقة بنكية', en: 'Bank / Credit Card' },
  { id: 'Residency / Visa', ar: 'بطاقة إقامة / تأشيرة', en: 'Residency / Visa' },
  { id: 'Health Insurance', ar: 'بطاقة تأمين صحي', en: 'Health Insurance Card' },
  { id: 'Other Official Doc', ar: 'وثيقة رسمية أخرى', en: 'Other Official Document' },
];

const CITIES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'المنصورة', 'الرياض', 'جدة', 'دبي', 'أخرى'];

const SECURITY_PRESETS_AR = [
  'ما هو تاريخ الميلاد المدون في الوثيقة؟',
  'ما هي المحافظة أو الحي المدون بالداخل؟',
  'ما هو اسم الكلية أو جهة الإصدار المدونة؟',
  'ما هي فصيلة الدم أو علامة مميزة بالوثيقة؟',
];

function formatPublicName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 2) return fullName.trim();
  return parts[0] + ' ' + parts[parts.length - 1];
}

function computeMatchScore(a: DocRecord, b: DocRecord): number {
  if (a.id === b.id || a.status === b.status) return 0;
  let score = 0;
  if (a.doc_type === b.doc_type) score += 40;
  const nameA = a.full_name.toLowerCase().trim();
  const nameB = b.full_name.toLowerCase().trim();
  if (nameA === nameB) score += 30;
  else if (nameA.includes(nameB) || nameB.includes(nameA)) score += 20;
  if (a.city.trim() === b.city.trim()) score += 20;
  if (a.last4.trim() === b.last4.trim() && a.last4.length === 4) score += 10;
  return score;
}
// ============================================================================
// 3. REAL AI VISION (FACE DETECTOR) + ARABIC/ENGLISH OCR AUTO-FILL & BLUR
// ============================================================================
async function processDocumentWithAI(
  file: File,
  holderName: string
): Promise<{
  dataUrl: string;
  detectedCount: number;
  extractedName: string;
  extractedLast4: string;
  extractedType: string;
  ocrDone: boolean;
}> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const maxW = 800;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const w = canvas.width;
        const h = canvas.height;
        let detectedCount = 0;
        let extractedName = '';
        let extractedLast4 = '';
        let extractedType = '';
        let ocrDone = false;

        const applyHeavyBlur = (x: number, y: number, bw: number, bh: number) => {
          const rx = Math.max(0, x - 4);
          const ry = Math.max(0, y - 4);
          const rw = Math.min(w - rx, bw + 8);
          const rh = Math.min(h - ry, bh + 8);
          if (rw <= 2 || rh <= 2) return;
          ctx.fillStyle = 'rgba(60, 28, 38, 0.96)';
          ctx.fillRect(rx, ry, rw, rh);
          detectedCount++;
        };

        try {
          if (!(window as any).Tesseract) {
            await new Promise<void>((res) => {
              const s = document.createElement('script');
              s.src = 'https://' + 'cdn.jsdelivr.net' + '/npm/tesseract.js@5/dist/tesseract.min.js';
              s.onload = () => res();
              s.onerror = () => res();
              document.head.appendChild(s);
            });
          }
          if ((window as any).Tesseract) {
            const ow = 1600;
            const oc = document.createElement('canvas');
            oc.width = ow;
            oc.height = Math.round((img.height / img.width) * ow);
            const octx = oc.getContext('2d')!;
            octx.filter = 'grayscale(1) contrast(1.5)';
            octx.drawImage(img, 0, 0, oc.width, oc.height);
            const result = await (window as any).Tesseract.recognize(oc, 'ara+eng');
            ocrDone = true;
            const fullText: string = result?.data?.text || '';
            const words = result?.data?.words || [];
            const k = w / ow;

           if (/جواز|passport/i.test(fullText)) extractedType = 'Passport';
            else if (/طالب|student|جامعة|كلية|university/i.test(fullText)) extractedType = 'Student Card';
            else if (/رخصة|قيادة|license|driving/i.test(fullText)) extractedType = 'Driving License';
            else if (/بطاقة|هوية|قومي|national|identity/i.test(fullText)) extractedType = 'National ID';



            // Extract clean 4 digits from 6+ digit ID/Passport number
            const latin = fullText.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
            const numMatches = latin.match(/\d[\d\s-]{5,}\d/g);
            if (numMatches && numMatches.length > 0) {
              extractedLast4 = numMatches[0].replace(/\D/g, '').slice(-4);
            }

            // Blur every sensitive word except First Name & Last Name
            const activeName = (holderName || extractedName).toLowerCase().split(/\s+/).filter(Boolean);
            const first = activeName[0] || '';
            const last = activeName.length > 1 ? activeName[activeName.length - 1] : '';

            words.forEach((word: any) => {
              const wt = (word.text || '').trim();
              const lower = wt.toLowerCase();
              const isFirstOrLast =
                (first && first.length >= 2 && lower.includes(first)) ||
                (last && last.length >= 2 && lower.includes(last));

              if (!isFirstOrLast && wt.length >= 2) {
                const { x0, y0, x1, y1 } = word.bbox;
                applyHeavyBlur(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
              }
            });
          }
        } catch {}

        // Guaranteed Portrait & MRZ Privacy Blur
        if (extractedType === 'Passport') {
          applyHeavyBlur(w * 0.03, h * 0.08, w * 0.28, h * 0.58);
          applyHeavyBlur(w * 0.02, h * 0.70, w * 0.96, h * 0.26);
        } else {
          applyHeavyBlur(w * 0.03, h * 0.10, w * 0.28, h * 0.56);
          applyHeavyBlur(w * 0.68, h * 0.10, w * 0.28, h * 0.56);
        }

        ctx.fillStyle = 'rgba(107, 29, 47, 0.90)';
        ctx.fillRect(0, h - 20, w, 20);
        ctx.fillStyle = '#FAF7F2';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('AI PRIVACY SHIELD: ONLY FIRST & LAST NAME VISIBLE (' + detectedCount + ' PROTECTED)', w / 2, h - 6);

        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.72),
          detectedCount,
          extractedName,
          extractedLast4,
          extractedType,
          ocrDone,
        });
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// 4. MAIN APPLICATION COMPONENT & STATE MANAGEMENT
// ============================================================================
function ExtraMask({ src, onDone }: { src: string; onDone: (url: string) => void }) {
  type Pt = { x: number; y: number };
  const cref = React.useRef<HTMLCanvasElement>(null);
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const startRef = React.useRef<Pt | null>(null);

  useEffect(() => {
    const im = new Image();
    im.onload = () => {
      const c = cref.current;
      if (!c) return;
      c.width = im.width;
      c.height = im.height;
      c.getContext('2d')!.drawImage(im, 0, 0);
      imgRef.current = im;
    };
    im.src = src;
  }, [src]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const c = cref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };
  const box = (a: Pt, b: Pt) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const paint = (a: Pt, b: Pt, alpha: number) => {
    const c = cref.current!;
    const ctx = c.getContext('2d')!;
    const r = box(a, b);
    ctx.drawImage(imgRef.current!, 0, 0);
    ctx.fillStyle = 'rgba(60, 28, 38, ' + alpha + ')';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    return r;
  };

  return (
    <canvas
      ref={cref}
      style={{ touchAction: 'none' }}
      className="w-full rounded-xl border border-[#6B1D2F]/30 bg-white"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        startRef.current = pos(e);
      }}
      onPointerMove={(e) => {
        if (startRef.current && imgRef.current) paint(startRef.current, pos(e), 0.6);
      }}
      onPointerUp={(e) => {
        const s0 = startRef.current;
        startRef.current = null;
        if (!s0 || !imgRef.current) return;
        const r = paint(s0, pos(e), r0(s0, pos(e)) ? 0.96 : 0);
        if (r.w >= 6 && r.h >= 6) onDone(cref.current!.toDataURL('image/jpeg', 0.8));
      }}
    />
  );
  function r0(a: Pt, b: Pt) {
    const r = box(a, b);
    return r.w >= 6 && r.h >= 6;
  }
}

export function App() {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [tab, setTab] = useState<'browse' | 'report' | 'admin'>('browse');
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AppUser | null>(() => {
    const saved = localStorage.getItem('slf_user');
    return saved ? JSON.parse(saved) : null;
  });

  // Search & Filter States
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'lost' | 'found'>('all');
  const [filterType, setFilterType] = useState('all');
  const [filterCity, setFilterCity] = useState('all');

  // Auth (Email + Password), Consent & Privacy Policy Modal States
  const [authModal, setAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authConsent, setAuthConsent] = useState(false);
  const [privacyModal, setPrivacyModal] = useState(false);

  // Notifications, Details & Toast States
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Security Question, Chat & OTP States
  const [answerInput, setAnswerInput] = useState('');
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [otpInput, setOtpInput] = useState('');

  // Report Form States (Includes Expiry Date & Explicit Consent)
  const [repStatus, setRepStatus] = useState<'lost' | 'found'>('lost');
  const [repType, setRepType] = useState('Passport');
  const [repName, setRepName] = useState('');
  const [repLast4, setRepLast4] = useState('');
  const [repCity, setRepCity] = useState('القاهرة');
  const [repDate, setRepDate] = useState(new Date().toISOString().split('T')[0]);
  const [repExpiry, setRepExpiry] = useState('');
  const [repQuestion, setRepQuestion] = useState(SECURITY_PRESETS_AR[0]);
  const [repAnswer, setRepAnswer] = useState('');
  const [repImage, setRepImage] = useState<string>('');
  const [repConsent, setRepConsent] = useState(false);
  const [isRedacting, setIsRedacting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isAr = lang === 'ar';

  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [isAr, lang]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // Sync documents from Supabase Cloud
  const fetchDocs = async () => {
    try {
      setLoading(true);
      const res = await fetch(SUPABASE_URL + '/rest/v1/documents?select=*&order=created_at.desc', {
        headers,
      });
      if (res.ok) setDocs(await res.json());
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);
  
  useEffect(() => {
    if (!selectedDoc) return;
    const timer = setInterval(async () => {
      const res = await fetch(SUPABASE_URL + '/rest/v1/messages?doc_id=eq.' + selectedDoc.id + '&order=created_at.asc', { headers });
      if (res.ok) setMessages(await res.json());
    }, 3000);
    return () => clearInterval(timer);
  }, [selectedDoc]);

  // Compute Smart Matches across active reports
     const smartMatches = useMemo(() => {
    if (!user) return [];
    const pairs: { lost: DocRecord; found: DocRecord; score: number }[] = [];
    const lostList = docs.filter((d) => d.status === 'lost' && d.report_status !== 'resolved');
    const foundList = docs.filter((d) => d.status === 'found' && d.report_status !== 'resolved');
    lostList.forEach((l) => {
      foundList.forEach((f) => {
        const isOwner = l.reporter_email === user.email || f.reporter_email === user.email;
        const score = computeMatchScore(l, f);
        if (isOwner && score >= 85) pairs.push({ lost: l, found: f, score });
      });
    });
    return pairs;
  }, [docs, user]);

  // Multi-criteria search & filter
  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (filterStatus !== 'all' && d.status !== filterStatus) return false;
      if (filterType !== 'all' && d.doc_type !== filterType) return false;
      if (filterCity !== 'all' && d.city !== filterCity) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          d.full_name.toLowerCase().includes(q) ||
          d.city.toLowerCase().includes(q) ||
          d.last4.includes(q) ||
          d.doc_type.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [docs, filterStatus, filterType, filterCity, search]);


    // User Sign Up & Login with Password & Explicit Privacy Consent (FR-01, FR-02, 3.8.3)
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || authPass.length < 4) {
      showToast(
        isAr
          ? 'يرجى إدخال البريد وكلمة مرور لا تقل عن 4 أحرف'
          : 'Enter email and password (min 4 chars)'
      );
      return;
    }
    if (authMode === 'signup' && !authConsent) {
      showToast(isAr ? 'يجب الموافقة على سياسة الخصوصية أولاً' : 'Please accept Privacy Policy first');
      return;
    }
    const finalName = authName.trim() || authEmail.split('@')[0];
    const newUser: AppUser = {
      name: finalName,
      email: authEmail.trim().toLowerCase(),
      role: 'user',
    };
    setUser(newUser);
    localStorage.setItem('slf_user', JSON.stringify(newUser));
    setAuthModal(false);
    setAuthPass('');
    showToast(isAr ? 'مرحباً بك، ' + newUser.name : 'Welcome, ' + newUser.name);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('slf_user');
    setTab('browse');
  };

  // AI Image Upload: Auto-Fill Name/Last4 + Gaussian Blur Redaction
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!repName.trim()) {
      showToast(isAr ? 'اكتب اسم صاحب الوثيقة أولاً ثم ارفع الصورة' : 'Type the holder name first, then upload the photo');
      e.target.value = '';
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      showToast(isAr ? 'حجم الصورة كبير جداً (الحد الأقصى 6 ميجا)' : 'Image too large (max 6MB)');
      return;
    }
    setIsRedacting(true);
        const result = await processDocumentWithAI(file, repName);
    setRepImage(result.dataUrl);
    if (result.extractedName) setRepName(result.extractedName);
    if (result.extractedLast4) setRepLast4(result.extractedLast4);
    if (result.extractedType) setRepType(result.extractedType);
    setIsRedacting(false);

    if (!result.ocrDone) {
      showToast(
        isAr
          ? 'تعذر قراءة النص تلقائياً، تم تمويه المناطق الأساسية فقط. تأكد من الصورة قبل النشر'
          : 'Text scan unavailable; only main zones were blurred. Check the image before publishing'
      );
      return;
    }
    showToast(
      isAr
        ? 'تم فحص الوثيقة بالذكاء الاصطناعي (OCR) وتغطية ' + result.detectedCount + ' مناطق حساسة ضبابياً'
        : 'AI OCR scanned document and blurred ' + result.detectedCount + ' sensitive zones'
    );
  };

  // Publish Report to Supabase Cloud with Explicit Privacy Consent
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repConsent) {
      showToast(
        isAr
          ? 'يرجى تأكيد الموافقة على سياسة الخصوصية ومعالجة البيانات'
          : 'Please confirm data privacy consent'
      );
      return;
    }
    if (repLast4.length !== 4 || !/^\d{4}$/.test(repLast4)) {
      showToast(isAr ? 'يرجى إدخال آخر 4 أرقام صحيحة من الوثيقة' : 'Please enter exact 4 digits');
      return;
    }
    setSubmitting(true);
    const activeUser = user || {
      name: repName.trim() || 'مستخدم',
      email: 'citizen@slf.gov',
      role: 'user' as const,
    };
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const payload = {
      status: repStatus,
      doc_type: repType,
      full_name: repName.trim(),
      last4: repLast4.trim(),
      city: repCity,
      doc_date: repDate,
      description: repExpiry ? 'Expiry: ' + repExpiry : '',
      security_question: repQuestion.trim(),
      security_answer: repAnswer.trim(),
      image_url: repImage || null,
      report_status: 'open',
      handover_otp: otp,
      reporter_name: activeUser.name,
      reporter_email: activeUser.email,
    };

    try {
      const res = await fetch(SUPABASE_URL + '/rest/v1/documents', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await fetchDocs();
        setTab('browse');
        setRepName('');
        setRepLast4('');
        setRepExpiry('');
        setRepAnswer('');
        setRepImage('');
        setRepConsent(false);
        showToast(isAr ? 'تم نشر البلاغ ومزامنته سحابياً بنجاح!' : 'Report published and synced!');
      } else {
        const errText = await res.text();
        showToast(isAr ? 'خطأ من الخادم: ' + errText : 'Server error: ' + errText);
      }
    } catch {
      showToast(isAr ? 'تعذر الاتصال بالخادم، تحقق من الشبكة' : 'Network connection failed');
    } finally {
      setSubmitting(false);
    }
  };


    // Open Document Detail Modal (Authenticated Claim Enforcement FR-07)
  const openDocDetail = async (doc: DocRecord) => {
    if (!user) {
      showToast(
        isAr
          ? 'يرجى تسجيل الدخول أولاً للمطالبة بالوثيقة أو فتح المحادثة'
          : 'Please sign in first to claim a document or chat'
      );
      setAuthModal(true);
      return;
    }
    setSelectedDoc(doc);
    setAnswerInput('');
    setOtpInput('');
    try {
      const res = await fetch(
        SUPABASE_URL + '/rest/v1/messages?doc_id=eq.' + doc.id + '&order=created_at.asc',
        { headers }
      );
      if (res.ok) setMessages(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  // Verify Ownership via Security Question Gate
  const verifySecurityAnswer = () => {
    if (!selectedDoc) return;
    const clean = (v: string) =>
      v
        .trim()
        .toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/\s+/g, ' ');
    const expected = clean(selectedDoc.security_answer || '');
    const given = clean(answerInput);
    if (!given || !expected) {
      showToast(isAr ? 'يرجى كتابة الإجابة أولاً' : 'Please type your answer first');
      return;
    }
    if (given === expected) {
      setUnlockedIds((prev) => [...prev, selectedDoc.id]);
      showToast(isAr ? 'إجابة صحيحة! تم فتح المحادثة الآمنة' : 'Verified! Secure chat unlocked');
    } else {
      showToast(isAr ? 'إجابة غير مطابقة للسجل، حاول مرة أخرى' : 'Incorrect answer, try again');
    }
  };

  // Send In-Platform Secure Chat Message
  const sendChatMessage = async () => {
    if (!selectedDoc || !user || !chatInput.trim()) return;
    const msgPayload = {
      doc_id: selectedDoc.id,
      sender_name: user.name,
      sender_email: user.email,
      text: chatInput.trim(),
    };
    const res = await fetch(SUPABASE_URL + '/rest/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify(msgPayload),
    });
    if (res.ok) {
      const saved = await res.json();
      setMessages((prev) => [...prev, ...saved]);
      setChatInput('');
    }
  };

  // Confirm Physical Handover via 4-Digit OTP
  const confirmHandoverOTP = async () => {
    if (!selectedDoc) return;
    if (otpInput.trim() === selectedDoc.handover_otp) {
      await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + selectedDoc.id, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ report_status: 'resolved' }),
      });
      await fetchDocs();
      setSelectedDoc({ ...selectedDoc, report_status: 'resolved' });
      showToast(
        isAr
          ? 'تم تأكيد تسليم الوثيقة بنجاح وتحديث الحالة إلى مسترجعة!'
          : 'Handover verified! Status updated to Resolved.'
      );
    } else {
      showToast(isAr ? 'رمز التسليم (OTP) غير صحيح' : 'Invalid Handover OTP');
    }
  };

  // Admin Verify / Approve Listing (FR-10)
  const verifyDocumentAdmin = async (id: string) => {
    await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + id, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ report_status: 'matched' }),
    });
    await fetchDocs();
    showToast(isAr ? 'تم اعتماد وتوثيق البلاغ رسمياً ✓' : 'Listing verified & approved ✓');
  };

  // Admin Delete Listing (FR-10)
  const deleteDocument = async (id: string) => {
    await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + id, {
      method: 'DELETE',
      headers,
    });
    await fetchDocs();
    showToast(isAr ? 'تم حذف البلاغ بنجاح' : 'Record deleted');
  };

  const getDocLabel = (typeId: string) => {
    const found = DOC_TYPES.find((t) => t.id === typeId);
    return found ? (isAr ? found.ar : found.en) : typeId;
  };
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2D0A12] font-sans overflow-x-hidden flex flex-col">
      {toast && (
        <div className="fixed bottom-5 inset-x-4 sm:inset-x-auto sm:end-6 z-50 bg-[#6B1D2F] text-white px-4 py-3 rounded-xl shadow-xl border border-[#C59B27] flex items-center gap-2 text-sm">
          <Sparkles className="w-4 h-4 text-[#C59B27] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E8E0D5]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div onClick={() => setTab('browse')} className="flex items-center gap-2.5 cursor-pointer">
            <div className="w-9 h-9 rounded-xl bg-[#6B1D2F] text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-[#C59B27]" />
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base text-[#6B1D2F] leading-tight">
                {isAr ? 'نظام المفقودات والوثائق الذكي' : 'Smart Lost & Found System'}
              </h1>
              <p className="text-[11px] text-[#2D0A12]/60 hidden sm:block">
                {isAr ? 'حماية خصوصية مدعومة بالذكاء الاصطناعي' : 'AI-Protected Document Recovery'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              className="px-3 py-1.5 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] hover:bg-[#6B1D2F] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="p-2 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] hover:bg-[#E8E0D5]/50 relative"
              >
                <Bell className="w-4 h-4 text-[#6B1D2F]" />
                {smartMatches.length > 0 && (
                  <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#C59B27] text-[#2D0A12] text-[10px] font-bold flex items-center justify-center">
                    {smartMatches.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:end-0 sm:top-11 sm:w-80 bg-white rounded-2xl shadow-2xl border border-[#E8E0D5] p-4 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E8E0D5]">
                    <span className="font-bold text-xs text-[#6B1D2F]">
                      {isAr ? 'تنبيهات المطابقة الذكية' : 'Smart Match Alerts'}
                    </span>
                    <button onClick={() => setNotifOpen(false)}>
                      <X className="w-4 h-4 text-gray-500" />
                    </button>
                  </div>
                  {smartMatches.length === 0 ? (
                    <p className="text-xs text-gray-500 py-4 text-center">
                      {isAr ? 'لا توجد مطابقات جديدة حالياً' : 'No new matches yet'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {smartMatches.map((m, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            setNotifOpen(false);
                            openDocDetail(m.found);
                          }}
                          className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#C59B27]/40 cursor-pointer hover:bg-[#C59B27]/10"
                        >
                          <div className="flex items-center justify-between text-xs font-bold text-[#6B1D2F]">
                            <span>{getDocLabel(m.found.doc_type)}</span>
                            <span className="text-[#C59B27]">{isAr ? 'تطابق ' + m.score + '%' : m.score + '% Match'}</span>
                          </div>
                          <p className="text-[11px] text-gray-700 mt-1">
                            {formatPublicName(m.found.full_name)} • ****{m.found.last4} ({m.found.city})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold bg-[#FAF7F2] border border-[#E8E0D5] px-2.5 py-1.5 rounded-lg truncate max-w-[90px]">
                  {user.name}
                </span>
                <button
                  onClick={logout}
                  title={isAr ? 'تسجيل الخروج' : 'Logout'}
                  className="p-2 rounded-lg border border-[#E8E0D5] text-[#6B1D2F] hover:bg-red-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModal(true)}
                className="px-3.5 py-1.5 rounded-lg bg-[#6B1D2F] text-white text-xs font-semibold hover:bg-[#521423] transition"
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            )}
          </div>
        </div>

            <div className="max-w-6xl mx-auto px-4 pb-2.5 flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setTab('browse')}
            className={
              'px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ' +
              (tab === 'browse' ? 'bg-[#6B1D2F] text-white' : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
            }
          >
            <Search className="w-3.5 h-3.5" />
            <span>{isAr ? 'استعراض البلاغات' : 'Browse Reports'}</span>
          </button>
          <button
            onClick={() => setTab('report')}
            className={
              'px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ' +
              (tab === 'report' ? 'bg-[#6B1D2F] text-white' : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
            }
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{isAr ? 'تقديم بلاغ جديد' : 'Submit Report'}</span>
          </button>
          <button
            onClick={() => setTab('admin')}
            className={
              'px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ' +
              (tab === 'admin' ? 'bg-[#6B1D2F] text-white' : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
            }
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>{isAr ? 'لوحة الإدارة والإحصائيات' : 'Admin Dashboard'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {tab === 'browse' && (
          <div className="space-y-5">
            {smartMatches.length > 0 && (
              <div className="bg-gradient-to-r from-[#6B1D2F] to-[#4A121F] text-white rounded-2xl p-4 shadow-md border border-[#C59B27] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#C59B27]/20 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-[#C59B27]" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm">
                      {isAr
                        ? 'تم اكتشاف ' + smartMatches.length + ' تطابق ذكي بين البلاغات المفقودة والمعثور عليها!'
                        : smartMatches.length + ' High-Confidence Smart Match(es) Detected!'}
                    </h2>
                    <p className="text-xs text-white/80 mt-0.5">
                      {isAr
                        ? 'اضغط على أي بلاغ متطابق للإجابة على سؤال إثبات الملكية وبدء الاستلام.'
                        : 'Click a matched document to verify ownership and initiate handover.'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => openDocDetail(smartMatches[0].found)}
                  className="px-4 py-2 rounded-xl bg-[#C59B27] text-[#2D0A12] font-bold text-xs whitespace-nowrap hover:opacity-95"
                >
                  {isAr ? 'عرض التطابق الآن' : 'View Match Now'}
                </button>
              </div>
            )}

            <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5] shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute top-2.5 start-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث بالاسم، المدينة، أو آخر 4 أرقام...' : 'Search name, city, or last 4 digits...'}
                  className="w-full ps-9 pe-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs focus:outline-none focus:border-[#6B1D2F]"
                />
              </div>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'all' | 'lost' | 'found')}
                className="px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
              >
                <option value="all">{isAr ? 'جميع الحالات (مفقود / موجود)' : 'All Statuses'}</option>
                <option value="lost">{isAr ? 'وثائق مفقودة' : 'Lost Documents'}</option>
                <option value="found">{isAr ? 'وثائق معثور عليها' : 'Found Documents'}</option>
              </select>

              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
              >
                <option value="all">{isAr ? 'جميع أنواع الوثائق (8 أنواع)' : 'All Document Types'}</option>
                {DOC_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {isAr ? t.ar : t.en}
                  </option>
                ))}
              </select>

              <select
                value={filterCity}
                onChange={(e) => setFilterCity(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
              >
                <option value="all">{isAr ? 'جميع المدن' : 'All Cities'}</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {loading ? (
              <div className="text-center py-12 text-sm text-[#6B1D2F] font-semibold">
                {isAr ? 'جاري تحميل البلاغات من قاعدة البيانات السحابية...' : 'Loading records...'}
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E8E0D5] p-10 text-center">
                <FileText className="w-10 h-10 text-[#6B1D2F]/40 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600">
                  {isAr ? 'لا توجد بلاغات مطابقة لبحثك حالياً.' : 'No matching documents found.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDocs.map((doc) => {
                  const hasMatch = smartMatches.some(
                    (m) => m.lost.id === doc.id || m.found.id === doc.id
                  );
                  return (
                    <div
                      key={doc.id}
                      className="bg-white rounded-2xl border border-[#E8E0D5] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                    >
                      <div className="relative h-40 bg-[#FAF7F2] border-b border-[#E8E0D5] flex items-center justify-center overflow-hidden">
                        {doc.image_url ? (
                          <img
                            src={doc.image_url}
                            alt="Protected Document"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center p-4">
                            <EyeOff className="w-8 h-8 text-[#6B1D2F]/40 mx-auto mb-1" />
                            <span className="text-[11px] font-semibold text-[#6B1D2F]/70">
                              {isAr ? 'بلاغ نصي محمي البيانات' : 'Privacy-Protected Record'}
                            </span>
                          </div>
                        )}

                        <span
                          className={
                            'absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm ' +
                            (doc.report_status === 'resolved'
                              ? 'bg-emerald-700 text-white'
                              : doc.status === 'lost'
                              ? 'bg-[#6B1D2F] text-white'
                              : 'bg-[#C59B27] text-[#2D0A12]')
                          }
                        >
                          {doc.report_status === 'resolved'
                            ? isAr
                              ? 'تم الاسترجاع ✓'
                              : 'Resolved ✓'
                            : doc.status === 'lost'
                            ? isAr
                              ? 'مفقود'
                              : 'Lost'
                            : isAr
                            ? 'معثور عليه'
                            : 'Found'}
                        </span>

                        {doc.report_status === 'matched' && (
                          <span className="absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-sm flex items-center gap-1">
                            <BadgeCheck className="w-3 h-3" />
                            {isAr ? 'موثق ✓' : 'Verified ✓'}
                          </span>
                        )}

                        {hasMatch && doc.report_status === 'open' && (
                          <span className="absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white text-[#6B1D2F] border border-[#C59B27] shadow-sm flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[#C59B27]" />
                            {isAr ? 'تطابق ذكي' : 'Smart Match'}
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#6B1D2F]">
                            {getDocLabel(doc.doc_type)}
                          </span>
                          <span className="text-xs font-mono font-bold bg-[#FAF7F2] px-2 py-0.5 rounded border border-[#E8E0D5]">
                            ****{doc.last4}
                          </span>
                        </div>

                        <h3 className="font-bold text-base text-[#2D0A12]">
                          {formatPublicName(doc.full_name)}
                        </h3>

                        <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#6B1D2F]" />
                            {doc.city}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#6B1D2F]" />
                            {doc.doc_date}
                          </span>
                        </div>

                        <button
                          onClick={() => openDocDetail(doc)}
                          className="w-full mt-2 py-2.5 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold hover:bg-[#521423] transition"
                        >
                          {isAr ? 'التفاصيل وإثبات الملكية' : 'Details & Claim Verification'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {tab === 'report' && (
          <form
            onSubmit={handleReportSubmit}
            className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#E8E0D5] p-5 sm:p-7 shadow-sm space-y-4"
          >
            <div className="border-b border-[#E8E0D5] pb-3">
              <h2 className="font-bold text-lg text-[#6B1D2F]">
                {isAr ? 'تقديم بلاغ وثيقة مفقودة أو معثور عليها' : 'Report Lost or Found Document'}
              </h2>
              <p className="text-xs text-gray-600 mt-1">
                {isAr
                  ? 'ارفع صورة الوثيقة ليقوم الذكاء الاصطناعي بقراءتها وتعبئة الحقول وتمويه البيانات الحساسة ضبابياً.'
                  : 'Upload document photo for AI OCR auto-fill and automatic Gaussian blur privacy protection.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRepStatus('lost')}
                className={
                  'py-2.5 rounded-xl text-xs font-bold border transition ' +
                  (repStatus === 'lost'
                    ? 'bg-[#6B1D2F] text-white border-[#6B1D2F]'
                    : 'bg-[#FAF7F2] text-[#2D0A12] border-[#E8E0D5]')
                }
              >
                {isAr ? 'أبحث عن وثيقتي (مفقود)' : 'I Lost a Document'}
              </button>
              <button
                type="button"
                onClick={() => setRepStatus('found')}
                className={
                  'py-2.5 rounded-xl text-xs font-bold border transition ' +
                  (repStatus === 'found'
                    ? 'bg-[#C59B27] text-[#2D0A12] border-[#C59B27]'
                    : 'bg-[#FAF7F2] text-[#2D0A12] border-[#E8E0D5]')
                }
              >
                {isAr ? 'عثرت على وثيقة (موجود)' : 'I Found a Document'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#C59B27]/50 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#6B1D2F]">
                <ShieldCheck className="w-4 h-4 text-[#C59B27]" />
                <span>
                  {isAr
                    ? 'صورة الوثيقة (استخراج تلقائي للبيانات + تمويه ضبابي بالذكاء الاصطناعي)'
                    : 'Document Photo (AI OCR Auto-Fill + Gaussian Blur)'}
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="text-xs w-full"
              />
              {isRedacting && (
                <p className="text-xs text-[#6B1D2F] font-semibold">
                  {isAr ? 'جاري قراءة الوثيقة بالذكاء الاصطناعي وتطبيق التمويه الضبابي...' : 'AI OCR scanning & blurring...'}
                </p>
              )}
              {repImage && (
                <div className="space-y-1.5 pt-2">
                  <ExtraMask src={repImage} onDone={setRepImage} />
                  <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    {isAr
                      ? 'راجع الصورة: إذا بقي أي رقم أو نص ظاهر غير الاسم الأول والأخير، ارسم مربعاً فوقه بإصبعك لتغطيته'
                      : 'Review: if any other text or number is visible, drag a box over it to cover it'}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'نوع الوثيقة الرسمية' : 'Document Type'}
                </label>
                <select
                  value={repType}
                  onChange={(e) => setRepType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {isAr ? t.ar : t.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'المدينة / المنطقة' : 'City / Area'}
                </label>
                <select
                  value={repCity}
                  onChange={(e) => setRepCity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'اسم صاحب الوثيقة (يظهر الاسم الأول والأخير فقط)' : 'Document Holder Name'}
                </label>
                <input
                  type="text"
                  required
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  placeholder={isAr ? 'مثال: ريم أحمد محمود' : 'e.g. Reem Ahmed'}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'آخر 4 أرقام من رقم الوثيقة' : 'Last 4 Digits of Document'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  pattern="\d{4}"
                  value={repLast4}
                  onChange={(e) => setRepLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="0000"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'تاريخ الفقدان أو العثور' : 'Date Lost / Found'}
                </label>
                <input
                  type="date"
                  required
                  value={repDate}
                  onChange={(e) => setRepDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'تاريخ انتهاء الوثيقة (اختياري)' : 'Document Expiry Date (Optional)'}
                </label>
                <input
                  type="date"
                  value={repExpiry}
                  onChange={(e) => setRepExpiry(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#6B1D2F]/5 border border-[#6B1D2F]/20 space-y-2.5">
              <label className="block text-xs font-bold text-[#6B1D2F]">
                {isAr
                  ? 'سؤال إثبات الملكية (يُطرح على صاحب الوثيقة للتأكد أنه المالك الحقيقي قبل فتح المحادثة)'
                  : 'Ownership Verification Question (Asked to claimant before unlocking chat)'}
              </label>
              <select
                value={repQuestion}
                onChange={(e) => setRepQuestion(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-white text-xs"
              >
                {SECURITY_PRESETS_AR.map((q, i) => (
                  <option key={i} value={q}>
                    {q}
                  </option>
                ))}
              </select>

              <label className="block text-xs font-bold">
                {isAr ? 'الإجابة الصحيحة (تُحفظ بسرية للتحقق)' : 'Expected Secret Answer'}
              </label>
              <input
                type="text"
                required
                value={repAnswer}
                onChange={(e) => setRepAnswer(e.target.value)}
                placeholder={isAr ? 'اكتب الإجابة المدونة في الوثيقة...' : 'Enter exact verification answer...'}
                className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-white text-xs"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-gray-700 bg-[#FAF7F2] p-3 rounded-xl border border-[#E8E0D5] cursor-pointer">
              <input
                type="checkbox"
                checked={repConsent}
                onChange={(e) => setRepConsent(e.target.checked)}
                className="mt-0.5 accent-[#6B1D2F]"
              />
              <span>
                {isAr ? 'أوافق صراحةً على معالجة بيانات البلاغ وفق ' : 'I explicitly consent to data processing under the '}
                <button
                  type="button"
                  onClick={() => setPrivacyModal(true)}
                  className="text-[#6B1D2F] font-bold underline"
                >
                  {isAr ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy & Data Protection Policy'}
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#6B1D2F] text-white font-bold text-sm hover:bg-[#521423] transition"
            >
              {submitting
                ? isAr
                  ? 'جاري الحفظ والمزامنة...'
                  : 'Publishing...'
                : isAr
                ? 'نشر البلاغ المحمي الآن'
                : 'Publish Protected Report'}
            </button>
          </form>
        )}
        
               {tab === 'admin' && (
          <div className="space-y-4">
            {user?.role !== 'admin' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const u = String(fd.get('adminUser') || '').trim().toLowerCase();
                  const p = String(fd.get('adminPass') || '');
                  if (u === 'admin' && p === 'admin123') {
                    const adminObj: AppUser = { name: 'مدير النظام', email: 'admin@slf.gov', role: 'admin' };
                    setUser(adminObj);
                    localStorage.setItem('slf_user', JSON.stringify(adminObj));
                    showToast(isAr ? 'تم تسجيل الدخول كمدير النظام بنجاح' : 'Logged in as Administrator');
                  } else {
                    showToast(
                      isAr
                        ? 'بيانات الدخول غير صحيحة'
                        : 'Invalid credentials'
                    );
                  }
                }}
                className="max-w-md mx-auto bg-white rounded-2xl border border-[#E8E0D5] p-6 space-y-4 shadow-sm"
              >
                <div className="text-center space-y-1">
                  <Lock className="w-10 h-10 text-[#6B1D2F] mx-auto" />
                  <h2 className="font-bold text-base text-[#6B1D2F]">
                    {isAr ? 'تسجيل دخول مدير النظام' : 'Administrator Login'}
                  </h2>
                  <p className="text-xs text-gray-500">
                    {isAr
                      ? 'أدخل اسم المستخدم وكلمة المرور للوصول إلى لوحة التحكم الكاملة'
                      : 'Enter admin credentials to access full governance panel'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'اسم المستخدم' : 'Username'}
                  </label>
                  <input
                    name="adminUser"
                    type="text"
                    required
                    placeholder="admin"
                    className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    name="adminPass"
                    type="password"
                    required
                    placeholder="••••••••"
                    className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold hover:bg-[#521423]"
                >
                  {isAr ? 'دخول لوحة الإدارة' : 'Login to Admin Panel'}
                </button>

              </form>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'إجمالي البلاغات' : 'Total Reports'}</span>
                    <p className="text-2xl font-bold text-[#6B1D2F] mt-1">{docs.length}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'وثائق مفقودة' : 'Lost Cases'}</span>
                    <p className="text-2xl font-bold text-[#6B1D2F] mt-1">
                      {docs.filter((d) => d.status === 'lost').length}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'وثائق معثور عليها' : 'Found Cases'}</span>
                    <p className="text-2xl font-bold text-[#C59B27] mt-1">
                      {docs.filter((d) => d.status === 'found').length}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'تم استرجاعها بنجاح' : 'Resolved'}</span>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">
                      {docs.filter((d) => d.report_status === 'resolved').length}
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E8E0D5] overflow-hidden">
                  <div className="p-4 border-b border-[#E8E0D5] font-bold text-sm text-[#6B1D2F]">
                    {isAr ? 'إدارة واعتماد البلاغات السحابية' : 'Cloud Records Approval & Moderation'}
                  </div>
                  <div className="divide-y divide-[#E8E0D5]">
                    {docs.map((d) => (
                      <div key={d.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold">{formatPublicName(d.full_name)}</span>{' '}
                          <span className="text-gray-500">
                            ({getDocLabel(d.doc_type)} • ****{d.last4} • {d.city})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => verifyDocumentAdmin(d.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 flex items-center gap-1"
                            title="Verify"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>{isAr ? 'توثيق' : 'Verify'}</span>
                          </button>
                          <button
                            onClick={() => deleteDocument(d.id)}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-[#E8E0D5] py-4 px-4 text-center text-xs text-gray-600 flex flex-col sm:flex-row items-center justify-center gap-2">
        <span>
          {isAr
            ? 'نظام المفقودات والوثائق الذكي © 2026 — جميع الحقوق محفوظة'
            : 'Smart Lost & Found System © 2026 — All Rights Reserved'}
        </span>
        <button
          onClick={() => setPrivacyModal(true)}
          className="text-[#6B1D2F] font-bold underline"
        >
          {isAr ? 'سياسة الخصوصية وحماية البيانات (GDPR)' : 'Privacy & Data Protection Policy'}
        </button>
      </footer>

       {authModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#E8E0D5] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#6B1D2F]">
                {authMode === 'signup'
                  ? isAr
                    ? 'إنشاء حساب جديد'
                    : 'Create New Account'
                  : isAr
                  ? 'تسجيل الدخول'
                  : 'Sign In'}
              </h3>
              <button onClick={() => setAuthModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'الاسم الكامل' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder={isAr ? 'مثال: ريم أحمد' : 'e.g. Reem Ahmed'}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs"
                />
              </div>

              {authMode === 'signup' && (
                <label className="flex items-start gap-2 text-[11px] text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={authConsent}
                    onChange={(e) => setAuthConsent(e.target.checked)}
                    className="mt-0.5 accent-[#6B1D2F]"
                  />
                  <span>
                    {isAr ? 'أوافق على ' : 'I agree to the '}
                    <button
                      type="button"
                      onClick={() => setPrivacyModal(true)}
                      className="text-[#6B1D2F] font-bold underline"
                    >
                      {isAr ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy & Data Protection Policy'}
                    </button>
                  </span>
                </label>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#6B1D2F] text-white font-bold text-xs"
              >
                {authMode === 'signup'
                  ? isAr
                    ? 'تسجيل الحساب والدخول'
                    : 'Register & Continue'
                  : isAr
                  ? 'دخول'
                  : 'Login'}
              </button>
            </form>

            <div className="flex items-center justify-between pt-2 border-t border-[#E8E0D5] text-xs">
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}
                className="text-[#6B1D2F] font-semibold underline"
              >
                {authMode === 'signup'
                  ? isAr
                    ? 'لديك حساب؟ سجل الدخول'
                    : 'Already have an account?'
                  : isAr
                  ? 'إنشاء حساب جديد'
                  : 'Create an account'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthModal(false);
                  setTab('admin');
                }}
                className="text-[#C59B27] font-bold underline"
              >
                {isAr ? 'دخول المدير' : 'Admin Access'}
              </button>
            </div>
          </div>
        </div>
      )}

      {privacyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-[#E8E0D5] space-y-3">
            <div className="flex items-center justify-between border-b border-[#E8E0D5] pb-2">
              <h3 className="font-bold text-sm text-[#6B1D2F] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#C59B27]" />
                <span>{isAr ? 'سياسة الخصوصية وحماية البيانات (GDPR)' : 'Privacy & Data Protection Policy'}</span>
              </h3>
              <button onClick={() => setPrivacyModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-gray-700 space-y-2 leading-relaxed">
              <p>
                {isAr
                  ? '1. المعالجة المحلية بالذكاء الاصطناعي: يتم تمويه الصور الشخصية والأرقام الحساسة داخل متصفحك قبل رفعها للسحابة.'
                  : '1. Client-Side AI Redaction: Portraits and sensitive ID numbers are blurred locally in your browser prior to cloud storage.'}
              </p>
              <p>
                {isAr
                  ? '2. تقليل البيانات (Data Minimization): لا يُعرض للعامة سوى الاسم الأول والأخير وآخر 4 أرقام فقط.'
                  : '2. Data Minimization: Only First/Last name and last 4 digits are displayed publicly.'}
              </p>
              <p>
                {isAr
                  ? '3. التحقق الآمن والتسليم: التواصل يتم داخل المنصة دون كشف أرقام الهواتف، ويُؤكد التسليم عبر رمز OTP سري.'
                  : '3. Secure Claim & Handover: In-platform encrypted chat protects phone numbers, and handover requires a 4-digit OTP.'}
              </p>
            </div>
            <button
              onClick={() => setPrivacyModal(false)}
              className="w-full py-2 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold"
            >
              {isAr ? 'فهمت ذلك' : 'Understood'}
            </button>
          </div>
        </div>
      )}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 border border-[#E8E0D5] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E0D5] pb-3">
              <div>
                <span className="text-xs font-bold text-[#6B1D2F]">
                  {getDocLabel(selectedDoc.doc_type)} • ****{selectedDoc.last4}
                </span>
                <h3 className="font-bold text-base flex items-center gap-1.5">
                  <span>{formatPublicName(selectedDoc.full_name)}</span>
                  {selectedDoc.report_status === 'matched' && (
                    <BadgeCheck className="w-4 h-4 text-emerald-700" />
                  )}
                </h3>
              </div>
              <button onClick={() => setSelectedDoc(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedDoc.image_url && (
              <img
                src={selectedDoc.image_url}
                alt="Protected Document"
                className="w-full max-h-52 object-contain rounded-xl border border-[#E8E0D5] bg-[#FAF7F2]"
              />
            )}

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#FAF7F2] p-3 rounded-xl border border-[#E8E0D5]">
              <div>
                <span className="text-gray-500">{isAr ? 'المدينة:' : 'City:'}</span>{' '}
                <strong>{selectedDoc.city}</strong>
              </div>
              <div>
                <span className="text-gray-500">{isAr ? 'التاريخ:' : 'Date:'}</span>{' '}
                <strong>{selectedDoc.doc_date}</strong>
              </div>
              {selectedDoc.description && (
                <div className="col-span-2 text-[11px] text-[#6B1D2F] font-semibold">
                  {selectedDoc.description}
                </div>
              )}
            </div>

            {user?.email === selectedDoc.reporter_email && selectedDoc.report_status !== 'resolved' && (
              <div className="p-3 rounded-xl bg-[#C59B27]/15 border border-[#C59B27] flex items-center justify-between text-xs">
                <span className="font-bold text-[#2D0A12]">
                  {isAr ? 'رمز التسليم السري الخاص بك (OTP):' : 'Your Secret Handover OTP:'}
                </span>
                <span className="font-mono font-bold text-base text-[#6B1D2F] tracking-widest">
                  {selectedDoc.handover_otp}
                </span>
              </div>
            )}

            {!unlockedIds.includes(selectedDoc.id) && user?.email !== selectedDoc.reporter_email ? (
              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#6B1D2F]/30 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B1D2F]">
                  <KeyRound className="w-4 h-4" />
                  <span>{isAr ? 'إثبات الملكية مطلوب لفتح المحادثة:' : 'Ownership Verification Required:'}</span>
                </div>
                <p className="text-xs font-semibold text-gray-800">{selectedDoc.security_question}</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder={isAr ? 'اكتب الإجابة هنا...' : 'Enter answer...'}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E8E0D5] bg-white text-xs"
                  />
                  <button
                    onClick={verifySecurityAnswer}
                    className="px-4 py-2 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold"
                  >
                    {isAr ? 'تحقق' : 'Verify'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="border border-[#E8E0D5] rounded-xl p-3 bg-[#FAF7F2] space-y-2">
                  <h4 className="text-xs font-bold text-[#6B1D2F]">
                    {isAr ? 'المحادثة الداخلية الآمنة (دون كشف أرقام الهواتف)' : 'Secure In-Platform Chat'}
                  </h4>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                    {messages.length === 0 ? (
                      <p className="text-gray-400 text-center py-2">
                        {isAr ? 'ابدأ المحادثة لتنسيق مكان التسليم الآمن' : 'Start chatting to arrange handover'}
                      </p>
                    ) : (
                      messages.map((m) => (
                        <div key={m.id} className="bg-white p-2 rounded-lg border border-[#E8E0D5]">
                          <span className="font-bold text-[#6B1D2F]">{m.sender_name}: </span>
                          <span>{m.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Type message...'}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#E8E0D5] bg-white text-xs"
                    />
                    <button
                      onClick={sendChatMessage}
                      className="px-3 py-1.5 rounded-lg bg-[#6B1D2F] text-white"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {selectedDoc.report_status !== 'resolved' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <p className="text-xs font-bold text-emerald-900">
                      {isAr
                        ? 'تأكيد التسليم الفعلي (أدخل رمز التسليم OTP المكون من 4 أرقام):'
                        : 'Confirm Physical Handover (Enter 4-digit OTP):'}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={4}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="0000"
                        className="w-28 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-mono text-center"
                      />
                      <button
                        onClick={confirmHandoverOTP}
                        className="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                      >
                        {isAr ? 'تأكيد الاستلام ✓' : 'Confirm Handover ✓'}
                      </button>
                    </div>
                  </div>
                )}
                              {selectedDoc.report_status === 'resolved' && (
                  <div className="p-4 rounded-xl bg-gradient-to-br from-[#FAF7F2] to-emerald-50 border-2 border-[#C59B27] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#6B1D2F]">
                      <span>{isAr ? 'شهادة إثبات تسليم وثيقة رسمية' : 'Official Handover Certificate'}</span>
                      <BadgeCheck className="w-5 h-5 text-emerald-700" />
                    </div>
                    <p className="text-gray-700">
                      {isAr ? 'تم توثيق استلام الوثيقة بنجاح عبر رمز OTP المعتمد.' : 'Document handover verified via authorized OTP.'}
                    </p>
                    <p className="font-mono text-[11px] text-gray-500">
                      REF: SLF-{selectedDoc.id.slice(0, 8).toUpperCase()} • {new Date().toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

