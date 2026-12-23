import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, PlusCircle, Bell, ShieldCheck, CheckCircle2, Lock, Send,
  LogOut, LayoutDashboard, Globe, FileText, Trash2, KeyRound,
  Sparkles, X, EyeOff, Calendar, MapPin, BadgeCheck, ShieldAlert,
  Eraser, RotateCcw, Eye
} from 'lucide-react';

// ============================================================================
// 1. إعداد الاتصال بقاعدة البيانات السحابية (SUPABASE REST API)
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
// 2. نماذج البيانات وأنواع الوثائق والأسئلة المقترحة حسب نوع الوثيقة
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

interface ClaimPayload {
  questions: string[];
  claimant_email?: string;
  claimant_name?: string;
  chosen_question?: string;
  claimant_answer?: string;
  decision?: 'pending' | 'accepted' | 'rejected';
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

// قائمة أسئلة مقترحة تلقائياً حسب نوع الوثيقة (يختار منها المُبلِّغ دون كتابة الإجابة)
const QUESTIONS_BY_DOC_TYPE: Record<string, string[]> = {
  Passport: [
    'ما هو تاريخ الميلاد المدون في جواز السفر؟',
    'ما هو مكان الميلاد / المحافظة المدونة؟',
    'ما هو تاريخ انتهاء جواز السفر؟',
    'ما هي جهة الإصدار المدونة؟',
  ],
  'National ID': [
    'ما هو تاريخ الميلاد المدون في البطاقة؟',
    'ما هو الحي أو الشارع المدون في العنوان؟',
    'ما هي المهنة أو الكلية المدونة في البطاقة؟',
    'ما هو تاريخ انتهاء البطاقة؟',
  ],
  'Student Card': [
    'ما هو الرقم الجامعي كاملاً؟',
    'ما هو اسم الكلية والتخصص؟',
    'ما هي السنة الدراسية أو الفرقة المدونة؟',
    'ما هو اسم الجامعة المدون؟',
  ],
  'Driving License': [
    'ما هي فصيلة الدم المدونة في الرخصة؟',
    'ما هي وحدة المرور الصادرة منها الرخصة؟',
    'ما هو تاريخ انتهاء الرخصة؟',
    'ما هو نوع الرخصة (خاصة / مهنية)؟',
  ],
  default: [
    'ما هو تاريخ الميلاد أو الإصدار المدون بالوثيقة؟',
    'ما هي الجهة أو الفرع الصادرة منه الوثيقة؟',
    'ما هو الرقم الكامل أو الرمز المميز بالداخل؟',
    'اذكر علامة مميزة موجودة على الوثيقة؟',
  ],
};

// دالة إخفاء الأسماء الوسطى وإظهار الاسم الأول واسم العائلة فقط
function formatPublicName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 2) return fullName.trim();
  return parts[0] + ' ' + parts[parts.length - 1];
}

// خوارزمية المطابقة الذكية الموزونة (40% نوع + 30% اسم + 20% مدينة + 10% أرقام)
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

// دالة تحليل هيكل الأسئلة والمطالبات المخزنة في قاعدة البيانات
function parseClaimData(doc: DocRecord): ClaimPayload {
  try {
    const parsed = JSON.parse(doc.security_question || '{}');
    if (Array.isArray(parsed.questions)) {
      return {
        questions: parsed.questions,
        claimant_email: parsed.claimant_email,
        claimant_name: parsed.claimant_name,
        chosen_question: parsed.chosen_question,
        claimant_answer: doc.security_answer || '',
        decision: parsed.decision || 'pending',
      };
    }
  } catch {}
  return {
    questions: doc.security_question ? [doc.security_question] : QUESTIONS_BY_DOC_TYPE.default,
    claimant_answer: doc.security_answer || '',
    decision: 'pending',
  };
}
// ============================================================================
// 3. محرك الذكاء الاصطناعي لقراءة النص بدقة (Enhanced OCR) بدون تشويه عشوائي
// ============================================================================
async function analyzeDocumentWithOCR(file: File): Promise<{
  cleanDataUrl: string;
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
        const maxW = 850;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let extractedLast4 = '';
        let extractedType = '';
        let ocrDone = false;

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
            const ow = 1800;
            const oc = document.createElement('canvas');
            oc.width = ow;
            oc.height = Math.round((img.height / img.width) * ow);
            const octx = oc.getContext('2d')!;
            octx.filter = 'grayscale(1) contrast(1.8) brightness(1.05)';
            octx.drawImage(img, 0, 0, oc.width, oc.height);

            const imgData = octx.getImageData(0, 0, oc.width, oc.height);
            const data = imgData.data;
            for (let i = 0; i < data.length; i += 4) {
              const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
              const val = avg > 128 ? 255 : 0;
              data[i] = data[i + 1] = data[i + 2] = val;
            }
            octx.putImageData(imgData, 0, 0);

            const result = await (window as any).Tesseract.recognize(oc, 'ara+eng');
            ocrDone = true;
            const fullText: string = result?.data?.text || '';

            if (/جواز|passport|republic/i.test(fullText)) extractedType = 'Passport';
            else if (/طالب|student|جامعة|كلية|university|faculty/i.test(fullText)) extractedType = 'Student Card';
            else if (/رخصة|قيادة|مرور|license|driving|traffic/i.test(fullText)) extractedType = 'Driving License';
            else if (/بنك|مصرف|visa|mastercard|bank/i.test(fullText)) extractedType = 'Bank Card';
            else if (/إقامة|تأشيرة|residency|iqama/i.test(fullText)) extractedType = 'Residency / Visa';
            else if (/تأمين|صحي|insurance|health/i.test(fullText)) extractedType = 'Health Insurance';
            else if (/بطاقة|هوية|قومي|national|identity/i.test(fullText)) extractedType = 'National ID';

        // تحويل الأرقام العربية إلى إنجليزية وتجاهل التواريخ الثلاثية لاستخراج آخر 4 أرقام من رقم الوثيقة الحقيقي
            const latin = fullText.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
            const noDates = latin.replace(/\b\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/g, ' ');
            const numMatches = noDates.match(/\b\d{4,10}(?:-\d{3,10})?\b|\b\d{6,16}\b/g);
            if (numMatches && numMatches.length > 0) {
              const bestId = numMatches
                .map((m) => m.replace(/\D/g, ''))
                .filter((digits) => digits.length >= 6)
                .sort((a, b) => b.length - a.length)[0];
              if (bestId) extractedLast4 = bestId.slice(-4);
            }

          }
        } catch {}

        resolve({
          cleanDataUrl: canvas.toDataURL('image/jpeg', 0.85),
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
// 4. أداة التمويه الضبابي اليدوي بالفرشاة (Gaussian Blur) + الممحاة (Eraser)
// ============================================================================
function InteractiveBlurEditor({
  originalSrc,
  isAr,
  onUpdate,
}: {
  originalSrc: string;
  isAr: boolean;
  onUpdate: (finalDataUrl: string, hasBlur: boolean) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const origImgRef = React.useRef<HTMLImageElement | null>(null);
  const blurredCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = React.useRef(false);
  const strokeCountRef = React.useRef(0);
  const [tool, setTool] = useState<'blur' | 'erase'>('blur');
  const [brushSize, setBrushSize] = useState(28);

  // تجهيز الصورة الأصلية ونسخة مموهة بالكامل بـ Gaussian Blur في الخلفية
  useEffect(() => {
    const im = new Image();
    im.onload = () => {
      const c = canvasRef.current;
      if (!c) return;
      c.width = im.width;
      c.height = im.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(im, 0, 0);
      origImgRef.current = im;

      const bc = document.createElement('canvas');
      bc.width = im.width;
      bc.height = im.height;
      const bctx = bc.getContext('2d')!;
      bctx.filter = 'blur(18px)';
      bctx.drawImage(im, -10, -10, im.width + 20, im.height + 20);
      blurredCanvasRef.current = bc;

      strokeCountRef.current = 0;
      onUpdate(c.toDataURL('image/jpeg', 0.78), false);
    };
    im.src = originalSrc;
  }, [originalSrc]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * c.width) / rect.width,
      y: ((e.clientY - rect.top) * c.height) / rect.height,
    };
  };

  // تطبيق الفرشاة الضبابية الحقيقية أو الممحاة عند السحب بالإصبع أو الماوس
  const applyBrush = (x: number, y: number) => {
    const c = canvasRef.current;
    const orig = origImgRef.current;
    const blurred = blurredCanvasRef.current;
    if (!c || !orig || !blurred) return;
    const ctx = c.getContext('2d')!;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, brushSize, 0, Math.PI * 2);
    ctx.clip();

    if (tool === 'blur') {
      ctx.drawImage(blurred, 0, 0);
      strokeCountRef.current += 1;
    } else {
      ctx.drawImage(orig, 0, 0);
    }
    ctx.restore();
  };

  // زر إعادة الضبط لمسح كل التظليل والبدء من جديد
  const handleReset = () => {
    const c = canvasRef.current;
    const orig = origImgRef.current;
    if (!c || !orig) return;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(orig, 0, 0);
    strokeCountRef.current = 0;
    onUpdate(c.toDataURL('image/jpeg', 0.78), false);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-xl border border-[#E8E0D5]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('blur')}
            className={
              'px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ' +
              (tool === 'blur' ? 'bg-[#6B1D2F] text-white' : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
            }
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{isAr ? 'فرشاة تمويه ضبابي' : 'Blur Brush'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('erase')}
            className={
              'px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ' +
              (tool === 'erase' ? 'bg-[#C59B27] text-[#2D0A12]' : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
            }
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>{isAr ? 'ممحاة' : 'Eraser'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="px-2 py-1 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] text-[11px] font-bold"
          >
            <option value={16}>{isAr ? 'حجم صغير' : 'Small'}</option>
            <option value={28}>{isAr ? 'حجم متوسط' : 'Medium'}</option>
            <option value={44}>{isAr ? 'حجم كبير' : 'Large'}</option>
          </select>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-bold flex items-center gap-1 hover:bg-red-100"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        style={{ touchAction: 'none' }}
        className="w-full rounded-xl border-2 border-[#6B1D2F]/40 bg-white cursor-crosshair shadow-sm"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          isDrawingRef.current = true;
          const pt = getCoords(e);
          applyBrush(pt.x, pt.y);
        }}
        onPointerMove={(e) => {
          if (!isDrawingRef.current) return;
          const pt = getCoords(e);
          applyBrush(pt.x, pt.y);
        }}

       // فحص بكسلات الصورة بعد الممحاة والتأكد من تظليل تفاصيل حقيقية (الوجه أو الأرقام) وليس مكاناً أبيض فارغاً
        onPointerUp={() => {
          if (!isDrawingRef.current) return;
          isDrawingRef.current = false;
          const c = canvasRef.current;
          const orig = origImgRef.current;
          if (c && orig) {
            const tc = document.createElement('canvas');
            tc.width = 100;
            tc.height = 100;
            const tctx = tc.getContext('2d')!;
            tctx.drawImage(orig, 0, 0, 100, 100);
            const d1 = tctx.getImageData(0, 0, 100, 100).data;
            tctx.drawImage(c, 0, 0, 100, 100);
            const d2 = tctx.getImageData(0, 0, 100, 100).data;
            let changedPixels = 0;
            for (let i = 0; i < d1.length; i += 4) {
              if (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) > 25) {
                changedPixels++;
              }
            }
            // يشترط تغير ألوان بكسلات حقيقية (وجه أو نصوص) وليس مجرد مساحة بيضاء فارغة
            onUpdate(c.toDataURL('image/jpeg', 0.78), changedPixels >= 280);
          }
        }}

      />
    </div>
  );
}
// ============================================================================
// 5. مكون التطبيق الرئيسي وإدارة الحالات (States)
// ============================================================================
export function App() {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [tab, setTab] = useState<'browse' | 'report' | 'admin'>('browse');
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AppUser | null>(() => {
    const saved = localStorage.getItem('slf_user');
    return saved ? JSON.parse(saved) : null;
  });

  // حالات البحث والفلترة في الصفحة الرئيسية
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'lost' | 'found'>('all');
  const [filterType, setFilterType] = useState('all');
  const [filterCity, setFilterCity] = useState('all');

  // حالات تسجيل الدخول وإنشاء الحساب وسياسة الخصوصية
  const [authModal, setAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authConsent, setAuthConsent] = useState(false);
  const [privacyModal, setPrivacyModal] = useState(false);

  // حالات التنبيهات ونافذة التفاصيل
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // حالات المطالبة بالوثيقة وموافقة المُبلِّغ والمحادثة ورمز OTP
  const [chosenClaimQ, setChosenClaimQ] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [otpInput, setOtpInput] = useState('');

  // حالات نموذج تقديم البلاغ + التمويه الضبابي الإلزامي + الأسئلة المختارة
  const [repStatus, setRepStatus] = useState<'lost' | 'found'>('found');
  const [repType, setRepType] = useState('Passport');
  const [repName, setRepName] = useState('');
  const [repLast4, setRepLast4] = useState('');
  const [repCity, setRepCity] = useState('القاهرة');
  const [repDate, setRepDate] = useState(new Date().toISOString().split('T')[0]);
  const [repExpiry, setRepExpiry] = useState('');
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([
    QUESTIONS_BY_DOC_TYPE.Passport[0],
    QUESTIONS_BY_DOC_TYPE.Passport[1],
  ]);
  const [rawImage, setRawImage] = useState<string>('');
  const [repImage, setRepImage] = useState<string>('');
  const [hasUserBlurred, setHasUserBlurred] = useState<boolean>(false);
  const [repConsent, setRepConsent] = useState(false);
  const [isRedacting, setIsRedacting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // حالات لوحة تحكم المدير المطورة (الفلاتر ومعاينة الصور)
  const [adminFilter, setAdminFilter] = useState<'all' | 'unverified' | 'pending_claim' | 'resolved'>('all');
  const [adminPreviewImg, setAdminPreviewImg] = useState<string | null>(null);

  const isAr = lang === 'ar';

  // تحديث الأسئلة المقترحة تلقائياً عند تغيير نوع الوثيقة
  useEffect(() => {
    const list = QUESTIONS_BY_DOC_TYPE[repType] || QUESTIONS_BY_DOC_TYPE.default;
    setSelectedQuestions([list[0], list[1]]);
  }, [repType]);

  // ضبط اتجاه الصفحة (RTL للعربية و LTR للإنجليزية)
  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [isAr, lang]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  // جلب البلاغات من قاعدة بيانات Supabase السحابية
  const fetchDocs = async () => {
    try {
      setLoading(true);
      const res = await fetch(SUPABASE_URL + '/rest/v1/documents?select=*&order=created_at.desc', {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setDocs(data);
        if (selectedDoc) {
          const updated = data.find((d: DocRecord) => d.id === selectedDoc.id);
          if (updated) setSelectedDoc(updated);
        }
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  // تحديث رسائل المحادثة لحظياً كل 3 ثوانٍ
  useEffect(() => {
    if (!selectedDoc) return;
    const timer = setInterval(async () => {
      const res = await fetch(
        SUPABASE_URL + '/rest/v1/messages?doc_id=eq.' + selectedDoc.id + '&order=created_at.asc',
        { headers }
      );
      if (res.ok) setMessages(await res.json());
    }, 3000);
    return () => clearInterval(timer);
  }, [selectedDoc]);

    // حساب التطابقات الذكية بنسبة 85% فأكثر بين المفقود والموجود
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

  // فلترة البلاغات المعروضة في الصفحة الرئيسية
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

  // تسجيل الدخول وإنشاء الحساب مع الموافقة الصريحة على الخصوصية
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || authPass.length < 4) {
      showToast(isAr ? 'يرجى إدخال البريد وكلمة مرور لا تقل عن 4 أحرف' : 'Enter email and password (min 4 chars)');
      return;
    }
    if (authMode === 'signup' && !authConsent) {
      showToast(isAr ? 'يجب الموافقة على سياسة الخصوصية أولاً' : 'Please accept Privacy Policy first');
      return;
    }
    const finalName = authName.trim() || authEmail.split('@')[0];
    const newUser: AppUser = { name: finalName, email: authEmail.trim().toLowerCase(), role: 'user' };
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

  // دالة رفع الصورة: تقرأ البيانات بالذكاء الاصطناعي (OCR) وتفتح أداة التمويه الضبابي اليدوي
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      showToast(isAr ? 'حجم الصورة كبير جداً (الحد الأقصى 6 ميجا)' : 'Image too large (max 6MB)');
      return;
    }
    setIsRedacting(true);
    const result = await analyzeDocumentWithOCR(file);
    setRawImage(result.cleanDataUrl);
    setRepImage(result.cleanDataUrl);
    setHasUserBlurred(false);
    if (result.extractedLast4) setRepLast4(result.extractedLast4);
    if (result.extractedType) setRepType(result.extractedType);
    setIsRedacting(false);

    showToast(
      result.ocrDone
        ? isAr
          ? 'تمت قراءة الوثيقة بالذكاء الاصطناعي! يرجى تظليل الصورة الشخصية والبيانات الحساسة بالضبابية الآن'
          : 'AI OCR read document! Now blur the photo and sensitive numbers with the brush'
        : isAr
        ? 'يرجى استخدام فرشاة التمويه الضبابي لتغطية الصورة الشخصية والأرقام الحساسة قبل النشر'
        : 'Please use the Blur Brush to cover photo and sensitive numbers before publishing'
    );
  };

  // دالة نشر البلاغ: تمنع الرفع إذا وجدت صورة لم يتم تظليلها ضبابياً (Mandatory Redaction Gate)
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rawImage && !hasUserBlurred) {
      showToast(
        isAr
          ? '⚠️ ممنوع النشر! يرجى تظليل الصورة الشخصية والبيانات الحساسة بفرشاة الضبابية أولاً'
          : '⚠️ Upload blocked! Please blur sensitive details with the Blur Brush first'
      );
      return;
    }
    if (repStatus === 'found' && selectedQuestions.length < 2) {
      showToast(isAr ? 'يرجى اختيار سؤالين على الأقل للتحقق من صاحب الوثيقة' : 'Select at least 2 verification questions');
      return;
    }
    if (!repConsent) {
      showToast(isAr ? 'يرجى تأكيد الموافقة على سياسة الخصوصية' : 'Please confirm data privacy consent');
      return;
    }
    if (repLast4.length !== 4 || !/^\d{4}$/.test(repLast4)) {
      showToast(isAr ? 'يرجى إدخال آخر 4 أرقام صحيحة من الوثيقة' : 'Please enter exact 4 digits');
      return;
    }
    setSubmitting(true);
    const activeUser = user || { name: repName.trim() || 'مستخدم', email: 'citizen@slf.gov', role: 'user' as const };
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const claimStruct: ClaimPayload = {
      questions: selectedQuestions,
      decision: 'pending',
    };

    const payload = {
      status: repStatus,
      doc_type: repType,
      full_name: repName.trim(),
      last4: repLast4.trim(),
      city: repCity,
      doc_date: repDate,
      description: repExpiry ? 'Expiry: ' + repExpiry : '',
      security_question: JSON.stringify(claimStruct),
      security_answer: '',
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
        setRawImage('');
        setRepImage('');
        setHasUserBlurred(false);
        setRepConsent(false);
        showToast(isAr ? 'تم نشر البلاغ المحمي ومزامنته سحابياً بنجاح!' : 'Protected report published!');
      } else {
        showToast(isAr ? 'خطأ من الخادم أثناء الحفظ' : 'Server error');
      }
    } catch {
      showToast(isAr ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSubmitting(false);
    }
  };
  // فتح نافذة تفاصيل الوثيقة والمطالبة (يتطلب تسجيل الدخول)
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
    const parsed = parseClaimData(doc);
    setChosenClaimQ(parsed.questions[0] || '');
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

  // إرسال إجابة صاحب الوثيقة (مع إمكانية اختيار سؤال بديل) ليراجعها المُبلِّغ
  const submitClaimAnswer = async () => {
    if (!selectedDoc || !user) return;
    if (!answerInput.trim()) {
      showToast(isAr ? 'يرجى كتابة إجابتك أولاً' : 'Please type your answer first');
      return;
    }
    const existing = parseClaimData(selectedDoc);
    const updatedStruct: ClaimPayload = {
      ...existing,
      claimant_email: user.email,
      claimant_name: user.name,
      chosen_question: chosenClaimQ || existing.questions[0],
      claimant_answer: answerInput.trim(),
      decision: 'pending',
    };

    const res = await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + selectedDoc.id, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        security_question: JSON.stringify(updatedStruct),
        security_answer: answerInput.trim(),
      }),
    });

    if (res.ok) {
      await fetchDocs();
      showToast(
        isAr
          ? 'تم إرسال إجابتك إلى الشخص الذي عثر على الوثيقة للمراجعة والموافقة!'
          : 'Your answer has been sent to the finder for review!'
      );
    }
  };

  // قرار المُبلِّغ (الذي وجد الوثيقة): قبول الإجابة لفتح المحادثة أو رفضها
  const handleFinderDecision = async (decision: 'accepted' | 'rejected') => {
    if (!selectedDoc) return;
    const existing = parseClaimData(selectedDoc);
    const updatedStruct: ClaimPayload = {
      ...existing,
      decision,
    };

    const res = await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + selectedDoc.id, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        security_question: JSON.stringify(updatedStruct),
        report_status: decision === 'accepted' ? 'matched' : 'open',
      }),
    });

    if (res.ok) {
      await fetchDocs();
      showToast(
        decision === 'accepted'
          ? isAr
            ? 'تم قبول إجابة المالك! فُتحت المحادثة الخاصة ورمز التسليم الآن'
            : 'Claim accepted! Private chat & Handover OTP unlocked'
          : isAr
          ? 'تم رفض المطالبة لعدم تطابق البيانات مع الوثيقة'
          : 'Claim rejected due to mismatch'
      );
    }
  };

  // إرسال رسالة داخل المحادثة الآمنة بين الطرفين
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

  // تأكيد التسليم الفعلي عبر رمز OTP المكون من 4 أرقام وإصدار الشهادة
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
          ? 'تم تأكيد تسليم الوثيقة بنجاح وإصدار شهادة الاستلام!'
          : 'Handover verified! Official certificate issued.'
      );
    } else {
      showToast(isAr ? 'رمز التسليم (OTP) غير صحيح' : 'Invalid Handover OTP');
    }
  };

  // توثيق البلاغ من لوحة المدير
  const verifyDocumentAdmin = async (id: string) => {
    await fetch(SUPABASE_URL + '/rest/v1/documents?id=eq.' + id, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ report_status: 'matched' }),
    });
    await fetchDocs();
    showToast(isAr ? 'تم اعتماد وتوثيق البلاغ رسمياً ✓' : 'Listing verified & approved ✓');
  };

  // حذف البلاغ المخالف من لوحة المدير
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

  // ============================================================================
  // 6. واجهة المستخدم الرسومية (JSX UI)
  // ============================================================================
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
                        ? 'اضغط على البلاغ المتطابق للإجابة على سؤال إثبات الملكية وبدء الاستلام.'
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

  {/* شبكة عرض بطاقات الوثائق المفقودة والمعثور عليها */}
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
                  const hasMatch = smartMatches.some((m) => m.lost.id === doc.id || m.found.id === doc.id);
                  const claimInfo = parseClaimData(doc);
                  return (
                    <div
                      key={doc.id}
                      className="bg-white rounded-2xl border border-[#E8E0D5] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                    >
                      <div className="relative h-40 bg-[#FAF7F2] border-b border-[#E8E0D5] flex items-center justify-center overflow-hidden">
                        {doc.image_url ? (
                          <img src={doc.image_url} alt="Protected Document" className="w-full h-full object-cover" />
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
                            ? isAr ? 'تم الاسترجاع ✓' : 'Resolved ✓'
                            : doc.status === 'lost'
                            ? isAr ? 'مفقود' : 'Lost'
                            : isAr ? 'معثور عليه' : 'Found'}
                        </span>

                        {claimInfo.claimant_answer && claimInfo.decision === 'pending' && (
                          <span className="absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-sm">
                            {isAr ? 'بانتظار موافقة المُبلِّغ' : 'Pending Review'}
                          </span>
                        )}

                        {hasMatch && doc.report_status === 'open' && !claimInfo.claimant_answer && (
                          <span className="absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white text-[#6B1D2F] border border-[#C59B27] shadow-sm flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[#C59B27]" />
                            {isAr ? 'تطابق ذكي' : 'Smart Match'}
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#6B1D2F]">{getDocLabel(doc.doc_type)}</span>
                          <span className="text-xs font-mono font-bold bg-[#FAF7F2] px-2 py-0.5 rounded border border-[#E8E0D5]">
                            ****{doc.last4}
                          </span>
                        </div>
                        <h3 className="font-bold text-base text-[#2D0A12]">{formatPublicName(doc.full_name)}</h3>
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
                          {isAr ? 'التفاصيل وإثبات الملكية (هذه وثيقتي)' : 'Details & Claim Document'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= التبويب الثاني: تقديم بلاغ جديد ================= */}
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
                  ? 'ارفع صورة الوثيقة ليقرأها الذكاء الاصطناعي، ثم ظلّل الصورة الشخصية والأرقام الحساسة بفرشاة الضبابية قبل النشر.'
                  : 'Upload document for AI OCR scan, then use the Gaussian Blur brush to cover sensitive details.'}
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

            {/* قسم رفع الصورة والتنبيه التحذيري وأداة الفرشاة الضبابية والممحاة */}
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#C59B27]/50 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#6B1D2F]">
                <ShieldCheck className="w-4 h-4 text-[#C59B27]" />
                <span>
                  {isAr
                    ? 'صورة الوثيقة (قراءة ذكية OCR + تمويه ضبابي يدوي إلزامي)'
                    : 'Document Photo (Smart OCR + Mandatory Manual Blur)'}
                </span>
              </div>

              <input type="file" accept="image/*" onChange={handleFileChange} className="text-xs w-full" />

              {isRedacting && (
                <p className="text-xs text-[#6B1D2F] font-semibold">
                  {isAr ? 'جاري قراءة بيانات الوثيقة بالذكاء الاصطناعي (OCR)...' : 'Scanning document via AI OCR...'}
                </p>
              )}

              {rawImage && (
                <div className="space-y-2 pt-1">
                  {/* شريط التنبيه الإلزامي فوق الصورة */}
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? '⚠️ تنبيه هام: يرجى تظليل الصورة الشخصية والرقم القومي/الجامعي وتاريخ الميلاد بفرشاة الضبابية قبل النشر لحماية الخصوصية (لن يُسمح برفع الصورة بدون تغطية).'
                        : '⚠️ Important: Please blur the portrait photo, full ID number, and birth date using the Blur Brush before publishing.'}
                    </span>
                  </div>

                  <InteractiveBlurEditor
                    originalSrc={rawImage}
                    isAr={isAr}
                    onUpdate={(finalUrl, blurred) => {
                      setRepImage(finalUrl);
                      setHasUserBlurred(blurred);
                    }}
                  />

                  <p className={'text-[11px] font-bold flex items-center gap-1 ' + (hasUserBlurred ? 'text-emerald-700' : 'text-red-600')}>
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {hasUserBlurred
                        ? isAr
                          ? '✓ تم تطبيق التمويه الضبابي بنجاح — يمكنك النشر الآن (أو استخدام الممحاة لتعديل أي جزء)'
                          : '✓ Blur applied — ready to publish (or use Eraser to refine)'
                        : isAr
                        ? '✕ لم يتم تظليل البيانات الحساسة بعد — اسحب إصبعك أو الماوس لتغطيتها'
                        : '✕ Sensitive areas not blurred yet — drag brush to cover them'}
                    </span>
                  </p>
                </div>
              )}
            </div>

            {/* الحقول الأساسية للوثيقة */}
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

            {/* اختيار سؤالين أو ثلاثة جاهزة حسب نوع الوثيقة (بدون كتابة الإجابة) */}
            {repStatus === 'found' && (
              <div className="p-4 rounded-xl bg-[#6B1D2F]/5 border border-[#6B1D2F]/20 space-y-2.5">
                <label className="block text-xs font-bold text-[#6B1D2F]">
                  {isAr
                    ? 'اختر سؤالين أو ثلاثة للتحقق من صاحب الوثيقة (لن تحتاج لكتابة الإجابة لأن الوثيقة بيدك):'
                    : 'Select 2 or 3 verification questions for the owner (no need to type answers):'}
                </label>
                <div className="space-y-1.5">
                  {(QUESTIONS_BY_DOC_TYPE[repType] || QUESTIONS_BY_DOC_TYPE.default).map((q, idx) => {
                    const checked = selectedQuestions.includes(q);
                    return (
                      <label
                        key={idx}
                        className="flex items-center gap-2 text-xs bg-white p-2.5 rounded-xl border border-[#E8E0D5] cursor-pointer hover:bg-[#FAF7F2]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              setSelectedQuestions(selectedQuestions.filter((item) => item !== q));
                            } else if (selectedQuestions.length < 3) {
                              setSelectedQuestions([...selectedQuestions, q]);
                            }
                          }}
                          className="accent-[#6B1D2F]"
                        />
                        <span>{q}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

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
                ? isAr ? 'جاري الحفظ والمزامنة...' : 'Publishing...'
                : isAr ? 'نشر البلاغ المحمي الآن' : 'Publish Protected Report'}
            </button>
          </form>
        )}

        {/* ================= التبويب الثالث: لوحة تحكم المدير المطورة ================= */}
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
                    showToast(isAr ? 'بيانات الدخول غير صحيحة' : 'Invalid credentials');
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
                    {isAr ? 'أدخل بيانات المدير للوصول إلى لوحة التحكم والإحصائيات' : 'Enter admin credentials'}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'اسم المستخدم' : 'Username'}</label>
                  <input name="adminUser" type="text" required placeholder="admin" className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'كلمة المرور' : 'Password'}</label>
                  <input name="adminPass" type="password" required placeholder="••••••••" className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-[#FAF7F2] text-xs" />
                </div>
                <button type="submit" className="w-full py-2.5 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold hover:bg-[#521423]">
                  {isAr ? 'دخول لوحة الإدارة' : 'Login to Admin Panel'}
                </button>
              </form>
            ) : (
              <>
                {/* 5 بطاقات إحصائية ذكية */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'إجمالي البلاغات' : 'Total Reports'}</span>
                    <p className="text-2xl font-bold text-[#6B1D2F] mt-1">{docs.length}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'مفقودات مفتوحة' : 'Open Lost'}</span>
                    <p className="text-2xl font-bold text-[#6B1D2F] mt-1">
                      {docs.filter((d) => d.status === 'lost' && d.report_status !== 'resolved').length}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'معثور عليها' : 'Open Found'}</span>
                    <p className="text-2xl font-bold text-[#C59B27] mt-1">
                      {docs.filter((d) => d.status === 'found' && d.report_status !== 'resolved').length}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5]">
                    <span className="text-xs text-gray-500">{isAr ? 'قيد مراجعة المالك' : 'Pending Claims'}</span>
                    <p className="text-2xl font-bold text-amber-600 mt-1">
                      {docs.filter((d) => {
                        const c = parseClaimData(d);
                        return Boolean(c.claimant_answer) && c.decision === 'pending';
                      }).length}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5] col-span-2 sm:col-span-1">
                    <span className="text-xs text-gray-500">{isAr ? 'تم التسليم بشهادة' : 'Resolved'}</span>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">
                      {docs.filter((d) => d.report_status === 'resolved').length}
                    </p>
                  </div>
                </div>

                {/* أشرطة تحليل بصرية لتوزيع البلاغات ونسبة نجاح الاسترجاع */}
                <div className="bg-white p-4 rounded-2xl border border-[#E8E0D5] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#6B1D2F]">
                      {isAr ? 'تحليل توزيع الوثائق ونسبة الاسترجاع' : 'Document Distribution & Recovery Rate'}
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200">
                      {isAr ? 'نسبة النجاح: ' : 'Recovery Rate: '}
                      {docs.length > 0
                        ? Math.round((docs.filter((d) => d.report_status === 'resolved').length / docs.length) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {DOC_TYPES.slice(0, 6).map((t) => {
                      const count = docs.filter((d) => d.doc_type === t.id).length;
                      const pct = docs.length > 0 ? Math.round((count / docs.length) * 100) : 0;
                      return (
                        <div key={t.id} className="space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold">
                            <span>{isAr ? t.ar : t.en}</span>
                            <span className="text-[#6B1D2F]">{count} ({pct}%)</span>
                          </div>
                          <div className="w-full h-2 bg-[#FAF7F2] rounded-full overflow-hidden border border-[#E8E0D5]">
                            <div className="h-full bg-[#6B1D2F] rounded-full" style={{ width: pct + '%' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                          {/* جدول إدارة البلاغات مع الفلاتر السريعة ومعاينة الصور */}
                <div className="bg-white rounded-2xl border border-[#E8E0D5] overflow-hidden">
                  <div className="p-4 border-b border-[#E8E0D5] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#6B1D2F]">
                      {isAr ? 'إدارة واعتماد البلاغات السحابية' : 'Cloud Records Approval & Moderation'}
                    </span>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {[
                        { id: 'all', label: isAr ? 'الكل' : 'All' },
                        { id: 'unverified', label: isAr ? 'غير موثق' : 'Unverified' },
                        { id: 'pending_claim', label: isAr ? 'قيد المراجعة' : 'Pending Claims' },
                        { id: 'resolved', label: isAr ? 'تم التسليم' : 'Resolved' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setAdminFilter(f.id as any)}
                          className={
                            'px-2.5 py-1 rounded-lg font-bold transition ' +
                            (adminFilter === f.id
                              ? 'bg-[#6B1D2F] text-white'
                              : 'bg-[#FAF7F2] text-[#2D0A12] border border-[#E8E0D5]')
                          }
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-[#E8E0D5]">
                    {docs
                      .filter((d) => {
                        if (adminFilter === 'unverified') return d.report_status === 'open';
                        if (adminFilter === 'pending_claim') {
                          const c = parseClaimData(d);
                          return Boolean(c.claimant_answer) && c.decision === 'pending';
                        }
                        if (adminFilter === 'resolved') return d.report_status === 'resolved';
                        return true;
                      })
                      .map((d) => (
                        <div key={d.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-bold">{formatPublicName(d.full_name)}</span>{' '}
                            <span className="text-gray-500">
                              ({getDocLabel(d.doc_type)} • ****{d.last4} • {d.city})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {d.image_url && (
                              <button
                                onClick={() => setAdminPreviewImg(d.image_url!)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E8E0D5] text-[#6B1D2F] font-bold hover:bg-[#E8E0D5]/50 flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{isAr ? 'معاينة الصورة' : 'Preview'}</span>
                              </button>
                            )}
                            <button
                              onClick={() => verifyDocumentAdmin(d.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 flex items-center gap-1"
                            >
                              <BadgeCheck className="w-3.5 h-3.5" />
                              <span>{isAr ? 'توثيق' : 'Verify'}</span>
                            </button>
                            <button
                              onClick={() => deleteDocument(d.id)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* نافذة معاينة الصورة المموهة للمدير */}
                {adminPreviewImg && (
                  <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-[#E8E0D5] pb-2">
                        <span className="font-bold text-xs text-[#6B1D2F]">
                          {isAr ? 'فحص جودة التمويه وحماية الخصوصية' : 'Privacy Blur Inspection'}
                        </span>
                        <button onClick={() => setAdminPreviewImg(null)}>
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <img src={adminPreviewImg} alt="Admin Inspection" className="w-full max-h-80 object-contain rounded-xl" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-[#E8E0D5] py-4 px-4 text-center text-xs text-gray-600 flex flex-col sm:flex-row items-center justify-center gap-2">
        <span>
          {isAr ? 'نظام المفقودات والوثائق الذكي © 2026 — جميع الحقوق محفوظة' : 'Smart Lost & Found System © 2026'}
        </span>
        <button onClick={() => setPrivacyModal(true)} className="text-[#6B1D2F] font-bold underline">
          {isAr ? 'سياسة الخصوصية وحماية البيانات (GDPR)' : 'Privacy & Data Protection Policy'}
        </button>
      </footer>

      {/* نافذة تسجيل الدخول وإنشاء الحساب */}
      {authModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-[#E8E0D5] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#6B1D2F]">
                {authMode === 'signup'
                  ? isAr ? 'إنشاء حساب جديد' : 'Create New Account'
                  : isAr ? 'تسجيل الدخول' : 'Sign In'}
              </h3>
              <button onClick={() => setAuthModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'الاسم الكامل' : 'Full Name'}</label>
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
                <label className="block text-xs font-bold mb-1">{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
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
                <label className="block text-xs font-bold mb-1">{isAr ? 'كلمة المرور' : 'Password'}</label>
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
                    <button type="button" onClick={() => setPrivacyModal(true)} className="text-[#6B1D2F] font-bold underline">
                      {isAr ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy & Data Protection Policy'}
                    </button>
                  </span>
                </label>
              )}

              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#6B1D2F] text-white font-bold text-xs">
                {authMode === 'signup'
                  ? isAr ? 'تسجيل الحساب والدخول' : 'Register & Continue'
                  : isAr ? 'دخول' : 'Login'}
              </button>
            </form>

            <div className="flex items-center justify-between pt-2 border-t border-[#E8E0D5] text-xs">
              <button
                type="button"
                onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}
                className="text-[#6B1D2F] font-semibold underline"
              >
                {authMode === 'signup'
                  ? isAr ? 'لديك حساب؟ سجل الدخول' : 'Already have an account?'
                  : isAr ? 'إنشاء حساب جديد' : 'Create an account'}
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

      {/* نافذة سياسة الخصوصية */}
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
                  ? '1. التمويه الضبابي المحلي: يتم تغطية الصور الشخصية والأرقام الحساسة بضبابية Gaussian Blur داخل متصفحك قبل النشر.'
                  : '1. Local Gaussian Blur: Portraits and sensitive numbers are blurred in your browser before publishing.'}
              </p>
              <p>
                {isAr
                  ? '2. تقليل البيانات (Data Minimization): لا يُعرض للعامة سوى الاسم الأول والأخير وآخر 4 أرقام فقط.'
                  : '2. Data Minimization: Only First/Last name and last 4 digits are displayed publicly.'}
              </p>
              <p>
                {isAr
                  ? '3. التحقق بموافقة المُبلِّغ والتسليم: يجيب المالك على سؤال التحقق ويراجعه المُبلِّغ قبل فتح المحادثة، ويُؤكد التسليم برمز OTP.'
                  : '3. Finder-Approved Claim & Handover: Finder verifies owner answers before unlocking chat, and handover uses a 4-digit OTP.'}
              </p>
            </div>
            <button onClick={() => setPrivacyModal(false)} className="w-full py-2 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold">
              {isAr ? 'فهمت ذلك' : 'Understood'}
            </button>
          </div>
        </div>
      )}
      {/* نافذة تفاصيل الوثيقة: إثبات الملكية وموافقة المُبلِّغ والمحادثة ورمز OTP */}
      {selectedDoc && (() => {
        const claimData = parseClaimData(selectedDoc);
        const isFinder = user?.email === selectedDoc.reporter_email;
        const isAccepted = claimData.decision === 'accepted' || selectedDoc.report_status === 'resolved';

        return (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 border border-[#E8E0D5] space-y-4">
              <div className="flex items-center justify-between border-b border-[#E8E0D5] pb-3">
                <div>
                  <span className="text-xs font-bold text-[#6B1D2F]">
                    {getDocLabel(selectedDoc.doc_type)} • ****{selectedDoc.last4}
                  </span>
                  <h3 className="font-bold text-base flex items-center gap-1.5">
                    <span>{formatPublicName(selectedDoc.full_name)}</span>
                    {selectedDoc.report_status === 'matched' && <BadgeCheck className="w-4 h-4 text-emerald-700" />}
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
                  <span className="text-gray-500">{isAr ? 'المدينة:' : 'City:'}</span> <strong>{selectedDoc.city}</strong>
                </div>
                <div>
                  <span className="text-gray-500">{isAr ? 'التاريخ:' : 'Date:'}</span> <strong>{selectedDoc.doc_date}</strong>
                </div>
                {selectedDoc.description && (
                  <div className="col-span-2 text-[11px] text-[#6B1D2F] font-semibold">{selectedDoc.description}</div>
                )}
              </div>

              {isFinder && isAccepted && selectedDoc.report_status !== 'resolved' && (
                <div className="p-3 rounded-xl bg-[#C59B27]/15 border border-[#C59B27] flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2D0A12]">
                    {isAr ? 'رمز التسليم السري الخاص بك (OTP):' : 'Your Secret Handover OTP:'}
                  </span>
                  <span className="font-mono font-bold text-base text-[#6B1D2F] tracking-widest">
                    {selectedDoc.handover_otp}
                  </span>
                </div>
              )}

              {isFinder && !isAccepted && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs">
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-amber-700" />
                    <span>{isAr ? 'مراجعة طلبات المطالبة (قارن الإجابة بالوثيقة التي بيدك):' : 'Review Claimant Answer:'}</span>
                  </div>
                  {!claimData.claimant_answer ? (
                    <p className="text-gray-600">
                      {isAr ? 'لم يرسل أي صاحب وثيقة إجابة على أسئلتك حتى الآن.' : 'No claim answers submitted yet.'}
                    </p>
                  ) : (
                    <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-2">
                      <p><strong>{isAr ? 'المُطالِب:' : 'Claimant:'}</strong> {claimData.claimant_name}</p>
                      <p><strong>{isAr ? 'السؤال المختار:' : 'Question:'}</strong> {claimData.chosen_question}</p>
                      <p className="text-[#6B1D2F] font-bold"><strong>{isAr ? 'إجابته:' : 'Answer:'}</strong> {claimData.claimant_answer}</p>
                      <div className="flex gap-2 pt-1">
                        <button onClick={() => handleFinderDecision('accepted')} className="flex-1 py-2 rounded-lg bg-emerald-700 text-white font-bold">
                          {isAr ? 'قبول وفتح الدردشة ✓' : 'Accept & Unlock Chat ✓'}
                        </button>
                        <button onClick={() => handleFinderDecision('rejected')} className="flex-1 py-2 rounded-lg bg-red-600 text-white font-bold">
                          {isAr ? 'رفض المطالبة ✕' : 'Reject Claim ✕'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!isFinder && !isAccepted && (
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#6B1D2F]/30 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B1D2F]">
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {isAr
                        ? 'هذه وثيقتي — اختر سؤالاً وأجب عليه ليراجعه الشخص الذي وجدها:'
                        : 'This is my document — pick a question to verify ownership:'}
                    </span>
                  </div>

                  <select
                    value={chosenClaimQ}
                    onChange={(e) => setChosenClaimQ(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8E0D5] bg-white text-xs font-semibold"
                  >
                    {claimData.questions.map((q, idx) => (
                      <option key={idx} value={q}>
                        {isAr ? 'سؤال ' + (idx + 1) + ': ' + q : 'Question ' + (idx + 1) + ': ' + q}
                      </option>
                    ))}
                  </select>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder={isAr ? 'اكتب إجابتك هنا (أو اختر سؤالاً بديلاً)...' : 'Enter your answer...'}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#E8E0D5] bg-white text-xs"
                    />
                    <button
                      onClick={submitClaimAnswer}
                      className="px-4 py-2 rounded-xl bg-[#6B1D2F] text-white text-xs font-bold"
                    >
                      {isAr ? 'إرسال للمراجعة' : 'Send'}
                    </button>
                  </div>

                  {claimData.claimant_email === user?.email && claimData.decision === 'pending' && (
                    <p className="text-[11px] text-amber-700 font-bold">
                      {isAr
                        ? '⏳ إجابتك مرسلة الآن وبانتظار مراجعة وقبول الشخص الذي وجد الوثيقة.'
                        : '⏳ Your answer is pending review by the finder.'}
                    </p>
                  )}
                  {claimData.claimant_email === user?.email && claimData.decision === 'rejected' && (
                    <p className="text-[11px] text-red-600 font-bold">
                      {isAr
                        ? '✕ تم رفض الإجابة السابقة؛ يمكنك اختيار سؤال بديل وإعادة المحاولة.'
                        : '✕ Previous answer rejected; try an alternative question.'}
                    </p>
                  )}
                </div>
              )}

              {isAccepted && (
                <div className="space-y-3">
                  <div className="border border-[#E8E0D5] rounded-xl p-3 bg-[#FAF7F2] space-y-2">
                    <h4 className="text-xs font-bold text-[#6B1D2F]">
                      {isAr ? 'المحادثة الداخلية الآمنة (تمت الموافقة ✓)' : 'Secure In-Platform Chat (Approved ✓)'}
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
                        {isAr
                          ? 'تم توثيق استلام الوثيقة بنجاح عبر رمز OTP المعتمد.'
                          : 'Document handover verified via authorized OTP.'}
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
        );
      })()}
    </div>
  );
}

export default App;




