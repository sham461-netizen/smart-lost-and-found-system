import { useEffect, useRef, useState } from 'react';
import { Camera, ScanFace, Trash2, Sparkles, ShieldCheck } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { uid, CITIES } from '@/services/seed';
import type { DocKind, DocReport, ReportKind } from '@/types';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  onSubmitted: (report: DocReport) => void;
  /** Auto-blur preset applied when the studio opens. */
  autoBlur?: boolean;
}

/**
 * Interactive HTML5-Canvas redaction studio.
 * Draws the uploaded image, lets the user drag blur boxes over sensitive
 * regions (auto-added when `autoBlur`), then exports a stamped JPEG with
 * "AI PRIVACY PROTECTED" burned into the pixels.
 */
export function RedactionStudio({ file, autoBlur = true, onSaved }: { file: File; autoBlur?: boolean; onSaved: (dataUrl: string) => void }) {
  const { t, lang } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Load the image once; seed an automatic blur band over the middle third
  // (typical zone of names / numbers on Egyptian IDs and passports).
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const c = canvasRef.current;
      if (!c) return;
      const maxW = 560;
      const scale = Math.min(1, maxW / img.width);
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      if (autoBlur) {
        setBoxes([{ x: c.width * 0.08, y: c.height * 0.3, w: c.width * 0.84, h: c.height * 0.28 }]);
      }
      draw();
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  /** Redraw canvas: image + pixelated blur under each box + overlay borders. */
  function draw() {
    const c = canvasRef.current;
    const img = imgRef.current;
    if (!c || !img) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    for (const b of allBoxes()) {
      // Pixelate: downscale into a tiny offscreen then blow back up.
      const px = 6;
      const tiny = document.createElement('canvas');
      tiny.width = Math.max(1, Math.floor(b.w / px));
      tiny.height = Math.max(1, Math.floor(b.h / px));
      const tctx = tiny.getContext('2d');
      if (tctx) {
        tctx.drawImage(img, (b.x / c.width) * img.width, (b.y / c.height) * img.height, (b.w / c.width) * img.width, (b.h / c.height) * img.height, 0, 0, tiny.width, tiny.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tiny, b.x, b.y, b.w, b.h);
        ctx.imageSmoothingEnabled = true;
      }
      ctx.strokeStyle = '#C59B27';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  }

  function allBoxes(): Box[] {
    if (!drag) return boxes;
    return [...boxes, { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) }];
  }

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxes, drag]);

  function pos(e: React.MouseEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  }

  /** Export final image with blur baked in + the gold AI stamp. */
  function save() {
    const c = canvasRef.current;
    if (!c) return;
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height + 46;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#2D0A12';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(c, 0, 0);
    // Stamp
    ctx.fillStyle = '#C59B27';
    ctx.fillRect(0, c.height, out.width, 46);
    ctx.fillStyle = '#2D0A12';
    ctx.font = `bold ${lang==='ar'?18:16}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('aiProtected'), out.width / 2, c.height + 23);
    const url = out.toDataURL('image/jpeg', 0.82);
    setSaved(url);
    onSaved(url);
  }

  return (
    <div className="rounded-2xl border border-gold/40 bg-gold-wash/40 p-4">
      <p className="mb-1 flex items-center gap-2 text-sm font-bold text-burgundy">
        <Sparkles size={16} className="text-gold-dark" />
        {t('redactionStudio')}
      </p>
      <p className="mb-3 text-xs text-wine/60">{t('redactionHint')}</p>
      <div className="overflow-hidden rounded-xl border border-sand">
        <canvas
          ref={canvasRef}
          className="block w-full cursor-crosshair touch-none"
          onMouseDown={(e) => { const p = pos(e); setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y }); }}
          onMouseMove={(e) => drag && setDrag({ ...drag, x1: pos(e).x, y1: pos(e).y })}
          onMouseUp={() => {
            if (drag) {
              const b = { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) };
              if (b.w > 8 && b.h > 8) setBoxes((bs) => [...bs, b]);
            }
            setDrag(null);
          }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-outline !py-1.5 !text-xs" onClick={() => setBoxes((bs) => [...bs, { x: 40, y: 40, w: 160, h: 60 }])}>
          {t('addBox')}
        </button>
        <button type="button" className="btn-outline !py-1.5 !text-xs" onClick={() => setBoxes([])}>
          <Trash2 size={13} />
          {t('clearBoxes')}
        </button>
        <button type="button" className="btn-primary !py-1.5 !text-xs" onClick={save} disabled={saved !== null}>
          <ShieldCheck size={14} />
          {t('saveImage')}
        </button>
        {saved && <span className="text-xs font-bold text-success">{t('imageProtectedNote')}</span>}
      </div>
    </div>
  );
}

/** Full "Report a document" form including the redaction studio step. */
export function ReportForm({ onSubmitted }: Props) {
  const { t, ts } = useLang();
  const [reportKind, setReportKind] = useState<ReportKind>('lost');
  const [kind, setKind] = useState<DocKind>('national_id');
  const [holderName, setHolderName] = useState('');
  const [last4, setLast4] = useState('');
  const [city, setCity] = useState<string>('cairo');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!holderName || !last4 || !question || !answer || last4.length !== 4) {
      setError(t('fillRequired'));
      return;
    }
    const report: DocReport = {
      id: uid('doc'),
      kind,
      reportKind,
      holderName,
      last4,
      city,
      date,
      securityQuestion: question,
      securityAnswer: answer.trim(),
      image,
      notes,
      status: 'open',
      pairedWith: null,
      handoverOtp: null,
      trustAwarded: 0,
      createdBy: 'user',
      createdAt: Date.now(),
    };
    onSubmitted(report);
  }

  return (
    <form className="mx-auto max-w-2xl space-y-5" onSubmit={submit}>
      <div className="text-center">
        <h1 className="text-2xl font-extrabold text-burgundy">{t('reportTitle')}</h1>
        <p className="mt-1 text-sm text-wine/60">{t('reportSubtitle')}</p>
      </div>

      {/* Lost / Found toggle */}
      <div className="grid grid-cols-2 gap-3">
        {(['lost', 'found'] as ReportKind[]).map((rk) => (
          <button
            type="button"
            key={rk}
            onClick={() => setReportKind(rk)}
            className={`rounded-2xl border-2 p-4 text-center font-bold transition ${
              reportKind === rk ? 'border-burgundy bg-burgundy text-white shadow-card' : 'border-sand bg-card text-wine/70 hover:border-burgundy/40'
            }`}
          >
            {rk === 'lost' ? t('iLost') : t('iFound')}
          </button>
        ))}
      </div>

      <div className="card-base space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-base">{t('docType')}</label>
            <select className="input-base" value={kind} onChange={(e) => setKind(e.target.value as DocKind)}>
              {(['passport', 'national_id', 'driving_license'] as DocKind[]).map((k) => (
                <option key={k} value={k}>
                  {ts(k)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-base">{t('holderName')}</label>
            <input className="input-base" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="..." />
          </div>
          <div>
            <label className="label-base">{t('last4')}</label>
            <input
              className="input-base"
              value={last4}
              inputMode="numeric"
              maxLength={4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
              placeholder="1234"
            />
          </div>
          <div>
            <label className="label-base">{t('cityLabel')}</label>
            <select className="input-base" value={city} onChange={(e) => setCity(e.target.value)}>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {ts(c)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-base">{t('dateLabel')}</label>
            <input type="date" className="input-base" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <div className="rounded-xl bg-burgundy-wash/60 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-burgundy">
            <ScanFace size={14} />
            {t('securityQuestion')}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input-base" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={reportKind === 'found' ? 'e.g. What is stamped on page 3?' : '...'} />
            <input className="input-base" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t('securityAnswer')} />
          </div>
        </div>

        <div>
          <label className="label-base">{t('notes')}</label>
          <textarea className="input-base min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        {/* Image + redaction */}
        <div className="space-y-3">
          <label className="btn-outline cursor-pointer">
            <Camera size={15} />
            {t('uploadImage')}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setImage(null);
                setStudioOpen(f !== null);
              }}
            />
          </label>
          {file && (
            <button type="button" className="btn-outline !py-1.5 !text-xs" onClick={() => setStudioOpen((o) => !o)}>
              {t('openRedaction')}
            </button>
          )}
          {file && studioOpen && (
            <RedactionStudio
              file={file}
              onSaved={(url) => {
                setImage(url);
                setStudioOpen(false);
              }}
            />
          )}
        </div>

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        <button type="submit" className="btn-primary w-full sm:w-auto">
          {t('submitReport')}
        </button>
      </div>
    </form>
  );
}
