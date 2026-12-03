import type {
  KhaasPalCategoryId,
  KhaasPalFilterTab,
  KhaasPalInvitation,
  KhaasPalRsvpStatus,
} from '../types/vaani';
import { getCategoryMeta } from '../data/demoKhaasPal';

export function formatKhaasPalDate(dateIso?: string): string {
  if (!dateIso || !dateIso.trim()) return 'Date to be announced';
  const trimmed = dateIso.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    const dt = new Date(year, monthIdx, day);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    }
  }
  const parsed = Date.parse(trimmed);
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
  return trimmed;
}

export function matchesKhaasPalFilterTab(
  category: KhaasPalCategoryId,
  filterTab: KhaasPalFilterTab
): boolean {
  if (filterTab === 'all') return true;
  return getCategoryMeta(category).filterGroup === filterTab;
}

export function getRsvpStatusBadgeMeta(status: KhaasPalRsvpStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'accepted':
      return {
        label: 'Accepted',
        className: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      };
    case 'maybe':
      return {
        label: 'Maybe Later',
        className: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'declined':
      return {
        label: 'Declined',
        className: 'bg-rose-100 text-rose-900 border-rose-200',
      };
    default:
      return {
        label: 'Pending RSVP',
        className: 'bg-purple-100 text-purple-900 border-purple-200',
      };
  }
}

export function buildKhaasPalShareUrl(shareCode: string): string {
  if (typeof window === 'undefined') {
    return `?invite=${encodeURIComponent(shareCode)}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('invite', shareCode);
  return url.toString();
}

export function extractInviteCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('invite') || url.searchParams.get('khaas_pal');
    if (code && /^[a-zA-Z0-9_-]{3,80}$/.test(code.trim())) {
      return code.trim();
    }
  } catch {
    // ignore invalid location URL
  }
  return null;
}

export function clearInviteCodeFromLocation(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite') || url.searchParams.has('khaas_pal')) {
      url.searchParams.delete('invite');
      url.searchParams.delete('khaas_pal');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history replace error
  }
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function parseDateTimeForCalendar(dateStr: string, timeStr?: string): {
  startUtc: Date;
  endUtc: Date;
} {
  const isoMatch = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const year = isoMatch ? Number(isoMatch[1]) : 2026;
  const month = isoMatch ? Number(isoMatch[2]) - 1 : 11;
  const day = isoMatch ? Number(isoMatch[3]) : 15;

  let hours = 18;
  let minutes = 0;
  if (timeStr) {
    const tm = timeStr.trim().match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
    if (tm) {
      hours = Number(tm[1]);
      minutes = Number(tm[2]);
      const meridiem = tm[3]?.toLowerCase();
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
    }
  }

  const start = new Date(year, month, day, hours, minutes, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return { startUtc: start, endUtc: end };
}

function toIcsTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export function downloadInvitationCalendarIcs(inv: KhaasPalInvitation): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const { startUtc, endUtc } = parseDateTimeForCalendar(inv.eventDate, inv.eventTime);
  const title = `${inv.eventTitle} – ${inv.hostName}`;
  const description = [
    inv.personalMessage,
    inv.additionalInfo ? `Details: ${inv.additionalInfo}` : '',
    `Shared via VaaniSetu Khaas Pal`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VaaniSetu//Khaas Pal//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${inv.id}@vaanisetu.app`,
    `DTSTAMP:${toIcsTimestamp(new Date())}`,
    `DTSTART:${toIcsTimestamp(startUtc)}`,
    `DTEND:${toIcsTimestamp(endUtc)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(inv.venue || 'Venue to be confirmed')}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `${inv.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'invitation'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return true;
}

export function buildGoogleCalendarLink(inv: KhaasPalInvitation): string {
  const { startUtc, endUtc } = parseDateTimeForCalendar(inv.eventDate, inv.eventTime);
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', `${inv.eventTitle} (${inv.hostName})`);
  url.searchParams.set('dates', `${toIcsTimestamp(startUtc)}/${toIcsTimestamp(endUtc)}`);
  if (inv.venue) url.searchParams.set('location', inv.venue);
  url.searchParams.set(
    'details',
    `${inv.personalMessage}${inv.additionalInfo ? `\n\n${inv.additionalInfo}` : ''}`
  );
  return url.toString();
}

export function buildShareMessageText(inv: KhaasPalInvitation, shareUrl: string): string {
  return (
    `✨ You have a special Khaas Pal invitation from ${inv.hostName}!\n\n` +
    `🎉 ${inv.eventTitle}\n` +
    `📅 ${formatKhaasPalDate(inv.eventDate)}${inv.eventTime ? ` · ${inv.eventTime}` : ''}\n` +
    `📍 ${inv.venue}\n\n` +
    `Tap to open your interactive invitation card:\n${shareUrl}`
  );
}

export function buildWhatsAppShareUrl(inv: KhaasPalInvitation, shareUrl: string): string {
  const text = buildShareMessageText(inv, shareUrl);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildMailtoShareUrl(inv: KhaasPalInvitation, shareUrl: string): string {
  const subject = `Special Invitation: ${inv.eventTitle} from ${inv.hostName}`;
  const body = buildShareMessageText(inv, shareUrl);
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function resizeUploadedInvitationPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Please select a photo smaller than 6 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read photo file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unsupported image format.'));
    image.src = rawDataUrl;
  });

  const maxDim = 760;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round((img.width || maxDim) * scale));
  const height = Math.max(1, Math.round((img.height || maxDim) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process image in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > 180_000 && quality > 0.45) {
    quality -= 0.12;
    output = canvas.toDataURL('image/jpeg', quality);
  }
  return output;
}

export function sanitizePhotoDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (
    trimmed.length <= 220_000 &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

export function computeCountdownParts(dateStr: string, timeStr?: string): {
  isPast: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  const { startUtc } = parseDateTimeForCalendar(dateStr, timeStr);
  const diffMs = startUtc.getTime() - Date.now();
  if (diffMs <= 0) {
    return { isPast: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { isPast: false, days, hours, minutes, seconds };
}

export function mergeKhaasPalInvitations(
  baseList: KhaasPalInvitation[],
  incomingList: KhaasPalInvitation[]
): KhaasPalInvitation[] {
  const map = new Map<string, KhaasPalInvitation>();
  for (const item of baseList) {
    map.set(item.id, item);
  }
  for (const item of incomingList) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
    } else {
      const existingTime = Date.parse(existing.updatedAt || '') || 0;
      const incomingTime = Date.parse(item.updatedAt || '') || 0;
      map.set(item.id, incomingTime >= existingTime ? item : existing);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => (Date.parse(b.updatedAt || b.createdAt) || 0) - (Date.parse(a.updatedAt || a.createdAt) || 0)
  );
}
