import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Camera,
  Check,
  Clock,
  Copy,
  Gift,
  HelpCircle,
  Mail,
  MapPin,
  RotateCcw,
  Share2,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { KhaasPalInvitation, KhaasPalRsvpStatus } from '../types/vaani';
import { getCategoryMeta, getThemeOption } from '../data/demoKhaasPal';
import {
  buildGoogleCalendarLink,
  buildKhaasPalShareUrl,
  buildMailtoShareUrl,
  buildWhatsAppShareUrl,
  computeCountdownParts,
  downloadInvitationCalendarIcs,
  formatKhaasPalDate,
  getRsvpStatusBadgeMeta,
  sanitizePhotoDataUrl,
} from '../services/khaasPalUtils';
import { VaaniPlaceMapCard } from './VaaniPlaceMapCard';

interface KhaasPalInteractiveExperienceProps {
  invitation: KhaasPalInvitation;
  mode?: 'modal' | 'preview' | 'shared';
  onClose?: () => void;
  onRsvp?: (invitationId: string, status: KhaasPalRsvpStatus) => void | Promise<void>;
  onMarkOpened?: (invitationId: string) => void;
  onNotify?: (message: string) => void;
}

const CONFETTI_PARTICLES = [
  { left: '8%', delay: '0ms', color: '#7C3AED' },
  { left: '20%', delay: '120ms', color: '#F59E0B' },
  { left: '34%', delay: '60ms', color: '#EC4899' },
  { left: '49%', delay: '180ms', color: '#10B981' },
  { left: '64%', delay: '90ms', color: '#F97316' },
  { left: '78%', delay: '140ms', color: '#8B5CF6' },
  { left: '90%', delay: '40ms', color: '#E11D48' },
];

export const KhaasPalInteractiveExperience: React.FC<KhaasPalInteractiveExperienceProps> = ({
  invitation,
  mode = 'modal',
  onClose,
  onRsvp,
  onMarkOpened,
  onNotify,
}) => {
  const [isOpened, setIsOpened] = useState(false);
  const [isAnimatingOpen, setIsAnimatingOpen] = useState(false);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showVenueMap, setShowVenueMap] = useState(false);
  const [countdown, setCountdown] = useState(() =>
    computeCountdownParts(invitation.eventDate, invitation.eventTime)
  );

  // Reset locked state when switching between invitations
  useEffect(() => {
    setIsOpened(false);
    setIsAnimatingOpen(false);
    setCopiedLink(false);
    setShowVenueMap(false);
    setCountdown(computeCountdownParts(invitation.eventDate, invitation.eventTime));
  }, [invitation.id, invitation.eventDate, invitation.eventTime]);

  useEffect(() => {
    if (!isOpened || invitation.interactionStyle !== 'event_countdown') return;
    setCountdown(computeCountdownParts(invitation.eventDate, invitation.eventTime));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdownParts(invitation.eventDate, invitation.eventTime));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpened, invitation.interactionStyle, invitation.eventDate, invitation.eventTime]);

  useEffect(() => {
    if (mode === 'preview' || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  const theme = useMemo(() => getThemeOption(invitation.themeColor), [invitation.themeColor]);
  const categoryMeta = useMemo(() => getCategoryMeta(invitation.category), [invitation.category]);
  const rsvpBadge = useMemo(
    () => getRsvpStatusBadgeMeta(invitation.rsvpStatus),
    [invitation.rsvpStatus]
  );
  const safePhotoUrl = useMemo(
    () => sanitizePhotoDataUrl(invitation.photoDataUrl),
    [invitation.photoDataUrl]
  );
  const shareUrl = useMemo(
    () => buildKhaasPalShareUrl(invitation.shareCode || invitation.id),
    [invitation.shareCode, invitation.id]
  );

  const handleOpenExperience = () => {
    if (isAnimatingOpen || isOpened) return;
    setIsAnimatingOpen(true);
    onMarkOpened?.(invitation.id);
    window.setTimeout(() => {
      setIsOpened(true);
      setIsAnimatingOpen(false);
    }, 340);
  };

  const handleReplay = () => {
    setIsAnimatingOpen(false);
    setIsOpened(false);
  };

  const handleRsvpClick = async (status: KhaasPalRsvpStatus) => {
    if (!onRsvp || rsvpBusy) return;
    setRsvpBusy(true);
    try {
      await onRsvp(invitation.id, status);
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      onNotify?.('Invitation link copied! Share it with anyone.');
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      onNotify?.(`Share link ready: ${shareUrl}`);
    }
  };

  const handleDeviceShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleCopyShareLink();
      return;
    }
    try {
      await navigator.share({
        title: `${invitation.eventTitle} · ${invitation.hostName}`,
        text: `You have a special Khaas Pal invitation from ${invitation.hostName}!`,
        url: shareUrl,
      });
    } catch {
      // user cancelled native share
    }
  };

  const handleAddToCalendar = () => {
    const ok = downloadInvitationCalendarIcs(invitation);
    if (ok) {
      onNotify?.('Calendar invite (.ics) downloaded.');
    }
  };

  const renderLockedVisual = () => {
    switch (invitation.interactionStyle) {
      case 'reveal_surprise':
        return (
          <div className="kp-float mx-auto w-28 h-28 rounded-3xl bg-white/90 border border-amber-200 shadow-md flex items-center justify-center relative">
            <svg viewBox="0 0 80 80" fill="none" className="w-20 h-20" aria-hidden="true">
              <rect x="14" y="34" width="52" height="34" rx="8" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
              <rect x="10" y="24" width="60" height="14" rx="5" fill="#FBBF24" stroke="#B45309" strokeWidth="2.5" />
              <rect x="36" y="24" width="8" height="44" fill="#DC2626" />
              <path d="M40 24C34 14 23 15 24 22C25 26 35 24 40 24Z" fill="#EF4444" />
              <path d="M40 24C46 14 57 15 56 22C55 26 45 24 40 24Z" fill="#EF4444" />
            </svg>
            <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
        );
      case 'elegant_card':
        return (
          <div className="kp-float mx-auto w-32 h-28 rounded-3xl bg-white/95 border border-amber-300 shadow-md flex items-center justify-center relative overflow-hidden">
            <svg viewBox="0 0 96 80" fill="none" className="w-24 h-20" aria-hidden="true">
              <rect x="12" y="10" width="35" height="60" rx="6" fill="#FFFBEB" stroke="#B45309" strokeWidth="2" />
              <rect x="49" y="10" width="35" height="60" rx="6" fill="#FFFBEB" stroke="#B45309" strokeWidth="2" />
              <circle cx="48" cy="40" r="12" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
              <path d="M48 33L50.3 37.8L55.5 38.5L51.7 42.1L52.6 47.3L48 44.8L43.4 47.3L44.3 42.1L40.5 38.5L45.7 37.8L48 33Z" fill="#FFFBEB" />
            </svg>
          </div>
        );
      case 'event_countdown':
        return (
          <div className="kp-float mx-auto w-28 h-28 rounded-3xl bg-white/95 border border-purple-200 shadow-md flex items-center justify-center relative">
            <svg viewBox="0 0 80 80" fill="none" className="w-20 h-20" aria-hidden="true">
              <circle cx="40" cy="42" r="24" fill="#F3ECFF" stroke="#7C3AED" strokeWidth="2.5" />
              <path d="M40 28V42L50 47" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="33" y="10" width="14" height="6" rx="3" fill="#F59E0B" />
            </svg>
          </div>
        );
      case 'photo_memory':
        return (
          <div className="kp-float mx-auto w-32 h-28 rounded-3xl bg-white/95 border border-rose-200 shadow-md flex items-center justify-center relative">
            <svg viewBox="0 0 96 80" fill="none" className="w-24 h-20" aria-hidden="true">
              <rect x="18" y="10" width="60" height="60" rx="6" transform="rotate(-4 48 40)" fill="#FFF1F2" stroke="#FB7185" strokeWidth="2" />
              <rect x="26" y="17" width="44" height="34" rx="4" transform="rotate(-4 48 40)" fill="#FECDD3" />
              <circle cx="40" cy="30" r="4" fill="#F59E0B" />
              <path d="M27 46L39 36L48 43L57 35L68 46H27Z" fill="#E11D48" fillOpacity="0.65" />
            </svg>
          </div>
        );
      default:
        return (
          <div
            className={`mx-auto w-36 h-28 rounded-3xl bg-white/95 border border-purple-200 shadow-md flex items-center justify-center relative transition-transform duration-300 ${
              isAnimatingOpen ? 'scale-105 -translate-y-1' : 'kp-float'
            }`}
          >
            <svg viewBox="0 0 112 84" fill="none" className="w-28 h-20" aria-hidden="true">
              <rect x="10" y="18" width="92" height="54" rx="10" fill="#FFF7ED" stroke="#C084FC" strokeWidth="2.5" />
              <path
                d="M12 20L56 50L100 20"
                stroke="#A855F7"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={isAnimatingOpen ? '#F3ECFF' : '#FAF5FF'}
              />
              <circle cx="56" cy="46" r="10" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
              <path d="M56 41L57.7 44.6L61.6 45.1L58.8 47.8L59.5 51.7L56 49.8L52.5 51.7L53.2 47.8L50.4 45.1L54.3 44.6L56 41Z" fill="#FFFBEB" />
            </svg>
          </div>
        );
    }
  };

  const isBirthdayCelebration =
    invitation.category === 'birthday' ||
    invitation.interactionStyle === 'reveal_surprise';

  const cardBody = (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border shadow-xl ${theme.bgClass}`}
      style={{ borderColor: theme.borderHex }}
    >
      {/* Top Bar inside Experience */}
      <div className="px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-black/5 bg-white/55 backdrop-blur-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 ${theme.badgeClass}`}
          >
            <span aria-hidden="true">{categoryMeta.badgeEmoji}</span>
            <span>{invitation.categoryLabel}</span>
          </span>
          {invitation.isDemo && (
            <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-slate-800 text-white">
              Demo Sample
            </span>
          )}
          {mode === 'preview' && (
            <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-purple-700 text-white">
              Live Preview
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isOpened && (
            <button
              type="button"
              onClick={handleReplay}
              className="min-h-[40px] px-3 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              title="Replay reveal animation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}
          {onClose && mode !== 'preview' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invitation"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Stage 1: Interactive Locked State */}
      {!isOpened ? (
        <div className="px-6 py-10 sm:py-14 text-center space-y-6 relative">
          <div className="space-y-2 max-w-md mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-widest text-purple-800">
              Khaas Pal · Special Moment
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
              Someone has a special surprise for you!
            </h2>
            <p className="text-sm sm:text-base font-medium text-slate-700">
              {invitation.guestName ? `For ${invitation.guestName} · ` : ''}
              Sent with warmth by <span className="font-bold text-slate-900">{invitation.hostName}</span>
            </p>
          </div>

          {renderLockedVisual()}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleOpenExperience}
              disabled={isAnimatingOpen}
              data-testid="khaas-pal-open-invitation-btn"
              className="min-h-[52px] px-7 py-3 rounded-2xl bg-gradient-to-r from-purple-700 via-fuchsia-700 to-amber-600 hover:from-purple-800 hover:to-amber-700 text-white font-extrabold text-base shadow-lg shadow-purple-900/20 inline-flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all"
            >
              <Gift className="w-5 h-5" />
              <span>{isAnimatingOpen ? 'Opening Your Invitation...' : 'Open Your Invitation'}</span>
            </button>
          </div>

          <p className="text-xs font-semibold text-slate-600">
            Tap above to reveal your interactive {invitation.categoryLabel.toLowerCase()}
          </p>
        </div>
      ) : (
        /* Stage 2: Opened Interactive Experience */
        <div className="kp-card-rise p-4 sm:p-7 space-y-5 relative">
          {/* Confetti celebration dots for Birthday / Surprise reveals */}
          {isBirthdayCelebration && (
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 overflow-hidden" aria-hidden="true">
              {CONFETTI_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className="kp-confetti-dot absolute top-2 w-2.5 h-2.5 rounded-full"
                  style={{
                    left: p.left,
                    animationDelay: p.delay,
                    backgroundColor: p.color,
                  }}
                />
              ))}
            </div>
          )}

          {/* Main Inner Invitation Card */}
          <div
            className="rounded-3xl bg-white/95 border shadow-sm p-5 sm:p-7 space-y-5"
            style={{ borderColor: theme.borderHex }}
          >
            {/* Ornamental Top Header */}
            <div className="text-center space-y-2 border-b border-slate-100 pb-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>{invitation.templateName}</span>
              </div>

              {invitation.guestName && (
                <p className="text-sm font-semibold text-purple-900 pt-1">
                  Dear {invitation.guestName},
                </p>
              )}

              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight"
                style={{ color: theme.textHex }}
              >
                {invitation.eventTitle}
              </h2>

              <p className="text-sm sm:text-base font-bold text-slate-700 inline-flex items-center justify-center gap-1.5">
                <User className="w-4 h-4 text-purple-700" />
                <span>Hosted by {invitation.hostName}</span>
              </p>
            </div>

            {/* Countdown Experience Block */}
            {invitation.interactionStyle === 'event_countdown' && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-50 via-amber-50 to-rose-50 border border-purple-200 text-center space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
                  {countdown.isPast ? 'Celebration Day Has Arrived!' : 'Counting Down To The Special Day'}
                </p>
                {!countdown.isPast && (
                  <div className="grid grid-cols-4 gap-2 max-w-sm mx-auto tabular-nums">
                    {[
                      { label: 'Days', val: countdown.days },
                      { label: 'Hours', val: countdown.hours },
                      { label: 'Mins', val: countdown.minutes },
                      { label: 'Secs', val: countdown.seconds },
                    ].map((unit) => (
                      <div
                        key={unit.label}
                        className="py-2 px-1 rounded-xl bg-white border border-purple-100 shadow-2xs"
                      >
                        <p className="text-lg sm:text-xl font-extrabold text-purple-900">
                          {String(unit.val).padStart(2, '0')}
                        </p>
                        <p className="text-[10px] font-bold uppercase text-slate-600">
                          {unit.label}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Photo Memory Reveal Block (uploaded photo OR stylized keepsake portrait) */}
            {(safePhotoUrl || invitation.interactionStyle === 'photo_memory') && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/70 border border-rose-200 max-w-md mx-auto text-center space-y-2.5">
                {safePhotoUrl ? (
                  <img
                    src={safePhotoUrl}
                    alt={invitation.photoCaption || `${invitation.eventTitle} keepsake`}
                    className="w-full max-h-64 object-cover rounded-xl border border-white shadow-sm"
                  />
                ) : (
                  <div className="w-full h-44 rounded-xl bg-gradient-to-br from-rose-100 via-amber-50 to-purple-100 border border-white shadow-xs flex flex-col items-center justify-center gap-2 px-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/90 border border-rose-200 flex items-center justify-center shadow-2xs">
                      <Camera className="w-7 h-7 text-rose-600" />
                    </div>
                    <p className="text-sm font-bold text-rose-950">
                      {invitation.hostName} · Cherished Keepsake
                    </p>
                  </div>
                )}
                <p className="text-xs sm:text-sm font-bold text-rose-950">
                  {invitation.photoCaption || `${invitation.hostName} · Special Memory`}
                </p>
              </div>
            )}

            {/* Personal Heartfelt Message */}
            <blockquote className="p-4 sm:p-5 rounded-2xl bg-slate-50/85 border border-slate-200/80 text-center">
              <p className="text-base sm:text-lg font-medium text-slate-800 leading-relaxed italic">
                “{invitation.personalMessage}”
              </p>
            </blockquote>

            {/* Date, Time & Venue Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-purple-50/65 border border-purple-100 flex items-start gap-3">
                <Calendar className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-purple-900">
                    Date
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {formatKhaasPalDate(invitation.eventDate)}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50/75 border border-amber-100 flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
                    Time
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {invitation.eventTime || 'Evening'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/65 border border-rose-100 flex items-start gap-3">
                <MapPin className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-rose-900">
                    Venue
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 break-words">
                    {invitation.venue}
                  </p>
                </div>
              </div>
            </div>

            {invitation.venue && mode !== 'preview' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowVenueMap((prev) => !prev)}
                  className="w-full min-h-[42px] px-4 rounded-2xl bg-slate-50 hover:bg-teal-50/70 border border-slate-200 hover:border-teal-200 text-xs sm:text-sm font-bold text-slate-800 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-teal-700" />
                  <span>
                    {showVenueMap
                      ? 'Hide Venue Map & Directions'
                      : 'View Venue on Google Maps & Get Directions'}
                  </span>
                </button>
                {showVenueMap && (
                  <VaaniPlaceMapCard
                    placeQuery={invitation.venue}
                    title={invitation.eventTitle}
                    subtitle={invitation.venue}
                    compact={true}
                  />
                )}
              </div>
            )}

            {invitation.additionalInfo && (
              <div className="px-4 py-3 rounded-2xl bg-amber-50/60 border border-amber-200/70 text-xs sm:text-sm font-medium text-amber-950">
                <span className="font-bold">Event Note: </span>
                {invitation.additionalInfo}
              </div>
            )}

            {/* RSVP Response Section */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-slate-900">
                  Will you join the celebration?
                </p>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${rsvpBadge.className}`}
                >
                  Status: {rsvpBadge.label}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={rsvpBusy || mode === 'preview'}
                  onClick={() => void handleRsvpClick('accepted')}
                  className={`min-h-[46px] px-4 py-2.5 rounded-2xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                    invitation.rsvpStatus === 'accepted'
                      ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
                      : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-950'
                  } disabled:opacity-60`}
                >
                  <Check className="w-4 h-4" />
                  <span>Accept Invitation</span>
                </button>

                <button
                  type="button"
                  disabled={rsvpBusy || mode === 'preview'}
                  onClick={() => void handleRsvpClick('maybe')}
                  className={`min-h-[46px] px-4 py-2.5 rounded-2xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                    invitation.rsvpStatus === 'maybe'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                      : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-950'
                  } disabled:opacity-60`}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Maybe Later</span>
                </button>

                <button
                  type="button"
                  disabled={rsvpBusy || mode === 'preview'}
                  onClick={() => void handleRsvpClick('declined')}
                  className={`min-h-[46px] px-4 py-2.5 rounded-2xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                    invitation.rsvpStatus === 'declined'
                      ? 'bg-rose-700 border-rose-700 text-white shadow-sm'
                      : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-950'
                  } disabled:opacity-60`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Decline Invitation</span>
                </button>
              </div>
              {mode === 'preview' && (
                <p className="text-xs text-slate-500">
                  Guest RSVP buttons become active once you send or share this invitation.
                </p>
              )}
            </div>

            {/* Calendar & Share Action Row */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleAddToCalendar}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Add to Calendar (.ics)</span>
              </button>

              <a
                href={buildGoogleCalendarLink(invitation)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Google Calendar</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
              </button>

              <a
                href={buildWhatsAppShareUrl(invitation, shareUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>

              <a
                href={buildMailtoShareUrl(invitation, shareUrl)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Email</span>
              </a>

              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={() => void handleDeviceShare()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>More</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (mode === 'preview') {
    return cardBody;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${invitation.eventTitle} interactive invitation`}
    >
      <div className="w-full max-w-2xl my-auto max-h-[92vh] overflow-y-auto rounded-3xl">
        {cardBody}
      </div>
    </div>
  );
};
