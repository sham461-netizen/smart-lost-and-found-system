import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageSquareLock, Send, ShieldCheck, Lock, CheckCircle2, KeyRound, Hourglass } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { useAppState, setState, pushNotification } from '@/services/store';
import { uid } from '@/services/seed';
import { KindPill, StatusPill } from './Navbar';
import type { DocReport } from '@/types';
import type { ClaimAttempt } from '@/types';

interface Props {
  report: DocReport;
  onBack: () => void;
}

/**
 * Report detail: identity verification (security question), secure chat
 * between claimant and reporter, and the 4-digit OTP physical handover
 * that resolves the case and awards Civic Trust Points.
 */
export function DetailView({ report: initial, onBack }: Props) {
  const { t, ts } = useLang();
  const s = useAppState();
  // Always read the fresh copy from state (it mutates through the flow).
  const report = s.reports.find((r) => r.id === initial.id) ?? initial;

  const [answer, setAnswer] = useState('');
  const [verified, setVerified] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [msg, setMsg] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const isReporter = report.createdBy === s.session;
  const canModerate = s.demoAdmin;
  const messages = s.messages.filter((m) => m.reportId === report.id);
  const claims = s.claims.filter((c) => c.reportId === report.id && c.status !== 'rejected');
  const approvedClaim = claims.find((c) => c.status === 'approved');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, verified]);

  /** Step 1 — verify the claimant against the hidden security answer. */
  function verify() {
    if (answer.trim() === report.securityAnswer.trim()) {
      setVerified(true);
      setVerifyError('');
      const claim: ClaimAttempt = {
        id: uid('claim'),
        reportId: report.id,
        claimant: s.session ?? 'user',
        answer: answer.trim(),
        status: 'pending',
        createdAt: Date.now(),
      };
      setState((st) => ({ claims: [...st.claims, claim] }));
      // Auto-approve the first correct claim: identity proven.
      setState((st) => ({
        claims: st.claims.map((c) => (c.id === claim.id ? { ...c, status: 'approved' } : c)),
        reports: st.reports.map((r) => (r.id === report.id ? { ...r, status: 'chat', pairedWith: claim.id } : r)),
      }));
      pushNotification({
        kind: 'claim',
        title: { en: 'Claim verified', ar: 'تم التحقق من المطالبة' },
        body: { en: 'Secure chat is now open for this document.', ar: 'فُتحت المحادثة الآمنة لهذه الوثيقة.' },
      });
      if (report.reportKind === 'lost') {
        pushNotification({
          kind: 'otp',
          title: { en: 'Your handover code', ar: 'رمز التسليم الخاص بك' },
          body: { en: 'Share the 4-digit code at the physical meeting.', ar: 'شارك رمز الـ ٤ أرقام عند اللقاء الفعلي.' },
        });
      }
    } else {
      setVerifyError(t('wrongAnswer'));
    }
  }

  /** Step 3 — confirm the physical handover with the 4-digit OTP. */
  function confirmHandover() {
    if (otp === report.handoverOtp) {
      setState((st) => ({
        reports: st.reports.map((r) =>
          r.id === report.id ? { ...r, status: 'resolved', handoverOtp: null, trustAwarded: 50 } : r,
        ),
      }));
      // Award trust points to reporter + claimant.
      const claimant = approvedClaim?.claimant ?? 'user';
      setState((st) => ({
        users: st.users.map((u) =>
          u.username === report.createdBy || u.username === claimant
            ? { ...u, trustPoints: u.trustPoints + 50, resolvedCount: u.resolvedCount + (u.username === report.createdBy ? 1 : 1) }
            : u,
        ),
      }));
      pushNotification({
        kind: 'resolved',
        title: { en: 'Case resolved', ar: 'تم حل الحالة' },
        body: { en: 'Handover confirmed. +50 Civic Trust Points awarded.', ar: 'تم تأكيد التسليم. مُنحت ٥٠ نقطة ثقة مدنية.' },
      });
      setOtpError('');
      setOtp('');
    } else {
      setOtpError(t('wrongOtp'));
    }
  }

  function sendMessage() {
    if (!msg.trim()) return;
    setState((st) => ({
      messages: [...st.messages, { id: uid('m'), reportId: report.id, sender: isReporter ? 'reporter' : 'claimer', text: msg.trim(), at: Date.now() }],
    }));
    setMsg('');
  }

  const chatUnlocked = verified || approvedClaim || isReporter || canModerate;
  const isResolved = report.status === 'resolved';
  const showOtpPanel = isReporter && report.handoverOtp;

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <button className="btn-outline !py-1.5 !text-xs" onClick={onBack}>
        <ArrowRight size={14} className="rtl:rotate-180" />
        {t('backToGrid')}
      </button>

      {/* Header card */}
      <div className="card-base animate-rise p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${report.reportKind === 'lost' ? 'bg-burgundy text-white' : 'bg-gold text-wine'}`}>
            {report.reportKind === 'lost' ? t('lost') : t('found')}
          </span>
          <KindPill kind={report.kind} />
          <StatusPill status={report.status} />
        </div>
        <h1 className="text-xl font-extrabold text-wine">{report.holderName}</h1>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-semibold uppercase text-wine/40">{t('last4')}</p>
            <p className="font-bold tracking-widest">••{report.last4.slice(2)}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-wine/40">{t('city')}</p>
            <p className="font-bold">{ts(report.city)}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-wine/40">{t('date')}</p>
            <p className="font-bold">{report.date}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-wine/40">{t('reportedBy')}</p>
            <p className="font-bold">{report.createdBy}</p>
          </div>
        </div>
        {report.notes && <p className="mt-3 rounded-xl bg-cream p-3 text-sm text-wine/70">{report.notes}</p>}

        {report.image && (
          <figure className="mt-4">
            <img src={report.image} alt="protected" className="w-full rounded-xl border border-sand" />
            <figcaption className="mt-1 text-center text-[11px] text-gold-dark">{t('revealedImage')}</figcaption>
          </figure>
        )}
      </div>

      {/* Claim flow */}
      {!isResolved && !isReporter && !chatUnlocked && (
        <div className="card-base animate-rise border-gold/40 p-6">
          <p className="mb-1 flex items-center gap-2 font-bold text-burgundy">
            <Lock size={16} className="text-gold-dark" />
            {t('claimTitle')}
          </p>
          <p className="mb-4 text-sm text-wine/60">{t('claimHint')}</p>
          <p className="mb-2 rounded-xl bg-burgundy-wash/60 p-3 text-sm font-semibold text-burgundy">{report.securityQuestion}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input-base flex-1" placeholder={t('yourAnswer')} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <button className="btn-primary" onClick={verify}>
              <KeyRound size={15} />
              {t('submitAnswer')}
            </button>
          </div>
          {verifyError && <p className="mt-2 text-sm font-semibold text-danger">{verifyError}</p>}
        </div>
      )}

      {/* Reporter: pending claims to approve */}
      {isReporter && claims.some((c) => c.status === 'pending') && !isResolved && (
        <div className="card-base animate-rise p-5">
          <p className="mb-2 flex items-center gap-2 font-bold text-burgundy">
            <Hourglass size={15} />
            {t('pendingClaim')}
          </p>
          {claims
            .filter((c) => c.status === 'pending')
            .map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream p-3 text-sm">
                <span>
                  <b>{c.claimant}</b> — <span className="text-wine/50">"{c.answer}"</span>
                </span>
                <span className="flex gap-2">
                  <button
                    className="btn-primary !py-1.5 !text-xs"
                    onClick={() => {
                      const code = String(Math.floor(1000 + Math.random() * 9000));
                      setState((st) => ({
                        claims: st.claims.map((x) => (x.id === c.id ? { ...x, status: 'approved' } : x)),
                        reports: st.reports.map((r) => (r.id === report.id ? { ...r, status: 'otp_sent', handoverOtp: code, pairedWith: c.id } : r)),
                      }));
                      pushNotification({
                        kind: 'otp',
                        title: { en: 'Claim approved', ar: 'تمت الموافقة على المطالبة' },
                        body: { en: t('otpSentNotif'), ar: t('otpSentNotif') },
                      });
                    }}
                  >
                    {t('approve')}
                  </button>
                  <button
                    className="btn-outline !py-1.5 !text-xs"
                    onClick={() => setState((st) => ({ claims: st.claims.map((x) => (x.id === c.id ? { ...x, status: 'rejected' } : x)) }))}
                  >
                    {t('reject')}
                  </button>
                </span>
              </div>
            ))}
        </div>
      )}

      {/* Secure chat */}
      {chatUnlocked && !isResolved && (approvedClaim || isReporter) && (
        <div className="card-base animate-rise p-5">
          <p className="mb-3 flex items-center gap-2 font-bold text-burgundy">
            <MessageSquareLock size={16} />
            {t('secureChat')}
          </p>
          <div className="max-h-64 space-y-2 overflow-auto rounded-xl bg-cream p-3">
            {messages.length === 0 && <p className="py-6 text-center text-sm text-wine/40">{t('chatPlaceholder')}</p>}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === 'reporter' ? 'justify-end' : 'justify-start'}`}>
                <span
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                    m.sender === 'reporter' ? 'bg-burgundy text-white' : 'border border-sand bg-white text-wine'
                  }`}
                >
                  {m.text}
                </span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div className="mt-3 flex gap-2">
            <input
              className="input-base flex-1"
              placeholder={t('chatPlaceholder')}
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            />
            <button className="btn-primary" onClick={sendMessage}>
              <Send size={15} />
            </button>
          </div>
        </div>
      )}

      {/* OTP handover */}
      {chatUnlocked && !isResolved && (
        <div className="card-base animate-rise border-gold/40 p-5">
          <p className="mb-1 flex items-center gap-2 font-bold text-burgundy">
            <ShieldCheck size={16} className="text-gold-dark" />
            {t('handoverTitle')}
          </p>
          <p className="mb-4 text-sm text-wine/60">{t('handoverHint')}</p>

          {showOtpPanel && (
            <p className="mb-3 rounded-xl bg-gold-wash p-3 text-sm font-bold text-gold-dark">
              {t('showOtpToReporter')} <span className="tracking-[0.4em]">{report.handoverOtp}</span>
            </p>
          )}

          {approvedClaim && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="input-base flex-1 tracking-[0.4em]"
                placeholder={t('enterOtp')}
                inputMode="numeric"
                maxLength={4}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
              <button className="btn-primary" onClick={confirmHandover} disabled={otp.length !== 4}>
                <CheckCircle2 size={15} />
                {t('confirmHandover')}
              </button>
            </div>
          )}
          {!approvedClaim && !isReporter && <p className="text-sm text-wine/50">{t('claimHint')}</p>}
          {otpError && <p className="mt-2 text-sm font-semibold text-danger">{otpError}</p>}
        </div>
      )}

      {/* Resolved celebration */}
      {isResolved && (
        <div className="card-base animate-rise border-success/40 bg-success/5 p-6 text-center">
          <CheckCircle2 size={36} className="mx-auto mb-2 text-success" />
          <p className="font-bold text-success">{t('handoverDone')}</p>
          <p className="mt-1 text-sm text-wine/60">{t('resolvedNotif')}</p>
        </div>
      )}
    </section>
  );
}
