import type {
  GmailEmailCategory,
  GmailEmailItem,
  GmailInboxPageResult,
} from '../types/vaani';
import { getAuthMutationHeaders } from './authClient';

export class GmailApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'GmailApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseGmailErrorResponse(
  res: Response,
  fallbackMessage: string
): Promise<GmailApiError> {
  try {
    const body = (await res.json()) as { error?: string; code?: string };
    return new GmailApiError(body.error || fallbackMessage, res.status, body.code);
  } catch {
    return new GmailApiError(fallbackMessage, res.status);
  }
}

function scopeGmailItem(
  item: GmailEmailItem,
  sourceAccount?: { id: string; email: string }
): GmailEmailItem {
  if (!sourceAccount) return item;
  return {
    ...item,
    id: `gm_inbox_${sourceAccount.id}_${item.gmailMessageId}`,
    accountId: sourceAccount.id,
    accountEmail: sourceAccount.email,
  };
}

export async function fetchBackendGmailInbox(
  accountId: string,
  options?: { pageToken?: string | null; maxResults?: number; q?: string }
): Promise<GmailInboxPageResult> {
  const params = new URLSearchParams();
  if (options?.pageToken) params.set('pageToken', options.pageToken);
  if (options?.maxResults) params.set('maxResults', String(options.maxResults));
  if (options?.q?.trim()) params.set('q', options.q.trim());

  const query = params.toString();
  const url = `/api/gmail/accounts/${encodeURIComponent(accountId)}/inbox${query ? `?${query}` : ''}`;

  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(
      res,
      'Could not load emails from this Gmail account.'
    );
  }

  const data = (await res.json()) as GmailInboxPageResult;
  return {
    emails: Array.isArray(data.emails) ? data.emails : [],
    nextPageToken: data.nextPageToken ?? null,
    resultSizeEstimate: Number(data.resultSizeEstimate ?? 0),
  };
}

export async function fetchLiveGmailInbox(
  accessToken: string,
  options?: {
    pageToken?: string | null;
    maxResults?: number;
    q?: string;
    sourceAccount?: { id: string; email: string };
  }
): Promise<GmailInboxPageResult> {
  const params = new URLSearchParams();
  if (options?.pageToken) params.set('pageToken', options.pageToken);
  if (options?.maxResults) params.set('maxResults', String(options.maxResults));
  if (options?.q?.trim()) params.set('q', options.q.trim());

  const query = params.toString();
  const url = `/api/gmail/inbox${query ? `?${query}` : ''}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(
      res,
      'Google session expired for this Gmail account. Please reconnect.'
    );
  }

  const data = (await res.json()) as GmailInboxPageResult;
  const rawEmails = Array.isArray(data.emails) ? data.emails : [];
  return {
    emails: rawEmails.map((item) => scopeGmailItem(item, options?.sourceAccount)),
    nextPageToken: data.nextPageToken ?? null,
    resultSizeEstimate: Number(data.resultSizeEstimate ?? 0),
  };
}

export async function fetchBackendGmailEmailDetail(
  accountId: string,
  gmailMessageId: string
): Promise<GmailEmailItem> {
  const url = `/api/gmail/accounts/${encodeURIComponent(accountId)}/inbox/${encodeURIComponent(gmailMessageId)}`;
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(res, 'Could not load this email.');
  }

  const data = (await res.json()) as { email?: GmailEmailItem };
  if (!data.email) {
    throw new GmailApiError('Email details were not returned.', 404);
  }
  return data.email;
}

export async function fetchLiveGmailEmailDetail(
  accessToken: string,
  gmailMessageId: string,
  sourceAccount?: { id: string; email: string }
): Promise<GmailEmailItem> {
  const url = `/api/gmail/inbox/${encodeURIComponent(gmailMessageId)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(res, 'Could not load this email.');
  }

  const data = (await res.json()) as { email?: GmailEmailItem };
  if (!data.email) {
    throw new GmailApiError('Email details were not returned.', 404);
  }
  return scopeGmailItem(data.email, sourceAccount);
}

export async function trashBackendGmailEmail(
  accountId: string,
  gmailMessageId: string
): Promise<{ ok: true; trashedId: string }> {
  const url = `/api/gmail/accounts/${encodeURIComponent(accountId)}/inbox/${encodeURIComponent(gmailMessageId)}/trash`;
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: getAuthMutationHeaders(),
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(
      res,
      'Could not delete this email from Gmail right now.'
    );
  }

  return (await res.json()) as { ok: true; trashedId: string };
}

export async function trashLiveGmailEmail(
  accessToken: string,
  gmailMessageId: string
): Promise<{ ok: true; trashedId: string }> {
  const url = `/api/gmail/inbox/${encodeURIComponent(gmailMessageId)}/trash`;
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...getAuthMutationHeaders(),
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    throw await parseGmailErrorResponse(
      res,
      'Could not delete this email from Gmail right now.'
    );
  }

  return (await res.json()) as { ok: true; trashedId: string };
}

export async function classifyGmailEmailsBatch(
  emails: Array<
    Pick<
      GmailEmailItem,
      'id' | 'gmailMessageId' | 'senderName' | 'senderEmail' | 'subject' | 'snippet' | 'hasAttachments'
    >
  >
): Promise<Record<string, GmailEmailCategory>> {
  if (emails.length === 0) return {};

  try {
    const res = await fetch('/api/gmail/classify', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify({
        emails: emails.slice(0, 40).map((item) => ({
          id: item.id,
          gmailMessageId: item.gmailMessageId,
          senderName: item.senderName,
          senderEmail: item.senderEmail,
          subject: item.subject,
          snippet: item.snippet,
          hasAttachments: item.hasAttachments,
        })),
      }),
    });

    if (!res.ok) return {};
    const data = (await res.json()) as {
      categories?: Record<string, GmailEmailCategory>;
    };
    return data.categories && typeof data.categories === 'object' ? data.categories : {};
  } catch {
    return {};
  }
}
