import type { NewsletterItem } from '../types/vaani';

export async function fetchLiveGmailNewsletters(
  accessToken: string,
  options?: { date?: string; sourceAccount?: { id: string; email: string } }
): Promise<NewsletterItem[]> {
  const params = new URLSearchParams();
  params.set('tzOffset', String(new Date().getTimezoneOffset()));
  if (options?.date) {
    params.set('date', options.date);
  }

  const res = await fetch(`/api/gmail/newsletters?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401 || res.status === 403) {
    const err = new Error(
      'Google session expired for this Gmail account. Please reconnect.'
    );
    err.name = 'GmailAuthError';
    throw err;
  }

  if (!res.ok) {
    throw new Error('Could not load newsletters from Gmail. Please try refreshing again.');
  }

  const data = (await res.json()) as { newsletters?: NewsletterItem[] };
  const rawItems = Array.isArray(data.newsletters) ? data.newsletters : [];
  const source = options?.sourceAccount;
  const seenIds = new Set<string>();
  const scoped: NewsletterItem[] = [];

  for (const item of rawItems) {
    const rawId = item.id.startsWith('nl-') ? item.id.slice(3) : item.id;
    const scopedId = source
      ? item.id.startsWith(`nl-${source.id}-`)
        ? item.id
        : `nl-${source.id}-${rawId}`
      : item.id;
    if (seenIds.has(scopedId)) continue;
    seenIds.add(scopedId);
    scoped.push({
      ...item,
      id: scopedId,
      sourceAccountId: source?.id ?? item.sourceAccountId,
      sourceAccountEmail: source?.email ?? item.sourceAccountEmail,
    });
  }

  return scoped;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function formatDateKeyLabel(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function sortChronologicalAsc(items: NewsletterItem[]): NewsletterItem[] {
  return [...items].sort(
    (a, b) => Date.parse(a.receivedAtIso) - Date.parse(b.receivedAtIso)
  );
}

export function sortReverseChronological(items: NewsletterItem[]): NewsletterItem[] {
  return [...items].sort(
    (a, b) => Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso)
  );
}

export function getOffsetDateKey(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getLocalDateKey(d);
}

export function formatOffsetDateParts(
  daysAgo: number,
  hour24: number,
  minute: number
): {
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  receivedAtIso: string;
} {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour24, minute, 0, 0);

  const dateKey = getLocalDateKey(d);
  const dateLabel = d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const timeLabel = `${h12}:${String(minute).padStart(2, '0')} ${ampm}`;

  return {
    dateKey,
    dateLabel,
    timeLabel,
    receivedAtIso: d.toISOString(),
  };
}

