import type {
  AuthConfigStatus,
  ConnectedGmailAccount,
  MobileOtpSendResult,
  NewsletterItem,
  VaaniMessage,
  VaaniSessionInfo,
  VerifiedMobileInfo,
} from '../types/vaani';

// Stored strictly in RAM for the current page lifetime; rotated per session by the backend
let activeCsrfToken: string | null = null;

function buildMutationHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'VaaniSetu',
  };
  if (activeCsrfToken) {
    headers['X-CSRF-Token'] = activeCsrfToken;
  }
  return headers;
}

export function getAuthMutationHeaders(): Record<string, string> {
  return buildMutationHeaders();
}

export class BackendAuthError extends Error {
  status: number;
  code?: string;
  cooldownRemainingSeconds?: number;
  retryAfterSeconds?: number;
  attemptsRemaining?: number;

  constructor(
    message: string,
    status: number,
    extra?: {
      code?: string;
      cooldownRemainingSeconds?: number;
      retryAfterSeconds?: number;
      attemptsRemaining?: number;
    }
  ) {
    super(message);
    this.name = 'BackendAuthError';
    this.status = status;
    this.code = extra?.code;
    this.cooldownRemainingSeconds = extra?.cooldownRemainingSeconds;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.attemptsRemaining = extra?.attemptsRemaining;
  }
}

async function parseErrorResponse(res: Response, fallbackMsg: string): Promise<BackendAuthError> {
  try {
    const body = (await res.json()) as {
      error?: string;
      code?: string;
      cooldownRemainingSeconds?: number;
      retryAfterSeconds?: number;
      attemptsRemaining?: number;
    };
    return new BackendAuthError(body.error || fallbackMsg, res.status, {
      code: body.code,
      cooldownRemainingSeconds: body.cooldownRemainingSeconds,
      retryAfterSeconds: body.retryAfterSeconds,
      attemptsRemaining: body.attemptsRemaining,
    });
  } catch {
    return new BackendAuthError(fallbackMsg, res.status);
  }
}

export async function fetchAuthConfigStatus(): Promise<AuthConfigStatus> {
  const res = await fetch('/api/auth/config-status', {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not load authentication configuration.');
  }
  return (await res.json()) as AuthConfigStatus;
}

export async function fetchAuthSession(): Promise<VaaniSessionInfo> {
  const res = await fetch('/api/auth/session', {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not check your VaaniSetu session.');
  }
  const data = (await res.json()) as VaaniSessionInfo;
  activeCsrfToken = data.csrfToken ?? null;
  return data;
}

export async function logoutVaaniSession(): Promise<void> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: buildMutationHeaders(),
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Unable to sign out right now.');
  }
  activeCsrfToken = null;
}

function isTrustedOAuthMessageOrigin(origin: string): boolean {
  if (!origin) return false;
  if (origin === window.location.origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.run.app') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export interface GoogleOAuthPopupResult {
  ok: boolean;
  purpose?: 'login' | 'connect_gmail' | 'reconnect_gmail';
  accountId?: string | null;
  email?: string;
  code?: string;
  error?: string;
}

export async function startGoogleOAuthPopup(params: {
  purpose: 'login' | 'connect_gmail' | 'reconnect_gmail';
  rememberMe?: boolean;
  accountId?: string;
  loginHint?: string;
  scopeMode?: 'readonly' | 'modify';
}): Promise<GoogleOAuthPopupResult> {
  // Open popup synchronously inside user click handler to avoid popup blockers
  const width = 520;
  const height = 660;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    'about:blank',
    'vaanisetu_google_oauth',
    `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    throw new BackendAuthError(
      'Popup window was blocked by your browser. Please allow popups for VaaniSetu and try again.',
      400,
      { code: 'POPUP_BLOCKED' }
    );
  }

  try {
    popup.document.title = 'Connecting to Google · VaaniSetu';
    popup.document.body.innerHTML =
      '<div style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#0f172a;background:#f8fafc"><p style="font-size:15px;font-weight:600">Opening Google Sign-In...</p></div>';
  } catch {
    // Ignore cross-origin write restrictions if any
  }

  const query = new URLSearchParams();
  query.set('purpose', params.purpose);
  query.set('rememberMe', params.rememberMe === false ? 'false' : 'true');
  if (params.accountId) query.set('accountId', params.accountId);
  if (params.loginHint) query.set('loginHint', params.loginHint);
  if (params.scopeMode === 'modify') query.set('scopeMode', 'modify');

  let authUrl = '';
  try {
    const res = await fetch(`/api/auth/google/url?${query.toString()}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      popup.close();
      throw await parseErrorResponse(res, 'Google OAuth could not be started.');
    }
    const json = (await res.json()) as { url?: string };
    if (!json.url) {
      popup.close();
      throw new BackendAuthError('Google authorization URL missing.', 500);
    }
    authUrl = json.url;
  } catch (err) {
    try {
      popup.close();
    } catch {
      // ignore
    }
    throw err;
  }

  // Navigate popup directly to Google OAuth URL (never rendered inside an iframe)
  popup.location.href = authUrl;

  return new Promise<GoogleOAuthPopupResult>((resolve, reject) => {
    let settled = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (timeoutTimer !== null) window.clearTimeout(timeoutTimer);
    };

    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthMessageOrigin(event.origin)) return;
      const data = event.data as
        | (GoogleOAuthPopupResult & { type?: string })
        | null
        | undefined;
      if (!data || data.type !== 'VAANISETU_GOOGLE_OAUTH_RESULT') return;

      settled = true;
      cleanup();
      try {
        popup.close();
      } catch {
        // ignore
      }
      if (data.ok) {
        resolve(data);
      } else {
        reject(
          new BackendAuthError(
            data.error || 'Google authentication was not completed.',
            401,
            { code: data.code }
          )
        );
      }
    };

    window.addEventListener('message', onMessage);

    pollTimer = window.setInterval(() => {
      if (settled) return;
      if (popup.closed) {
        // Wait a short beat in case postMessage arrived on the exact frame the popup closed
        window.setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(
            new BackendAuthError(
              'Google authentication window was closed before completing.',
              499,
              { code: 'POPUP_CLOSED' }
            )
          );
        }, 300);
      }
    }, 350);

    timeoutTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        popup.close();
      } catch {
        // ignore
      }
      reject(
        new BackendAuthError('Google authentication timed out. Please try again.', 408, {
          code: 'OAUTH_TIMEOUT',
        })
      );
    }, 5 * 60 * 1000);
  });
}

export async function syncBackendGmailAccount(accountId: string): Promise<{
  account: ConnectedGmailAccount;
  messages: VaaniMessage[];
  newsletters: NewsletterItem[];
}> {
  const res = await fetch(`/api/gmail/accounts/${encodeURIComponent(accountId)}/sync`, {
    method: 'POST',
    credentials: 'include',
    headers: buildMutationHeaders(),
    body: JSON.stringify({ tzOffset: new Date().getTimezoneOffset() }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not sync emails from this Gmail account.');
  }
  return (await res.json()) as {
    account: ConnectedGmailAccount;
    messages: VaaniMessage[];
    newsletters: NewsletterItem[];
  };
}

export async function fetchBackendGmailNewsletters(
  accountId: string,
  options?: { date?: string }
): Promise<NewsletterItem[]> {
  const params = new URLSearchParams();
  params.set('tzOffset', String(new Date().getTimezoneOffset()));
  if (options?.date) params.set('date', options.date);
  const res = await fetch(
    `/api/gmail/accounts/${encodeURIComponent(accountId)}/newsletters?${params.toString()}`,
    {
      credentials: 'include',
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not load newsletters from Gmail.');
  }
  const data = (await res.json()) as { newsletters?: NewsletterItem[] };
  return Array.isArray(data.newsletters) ? data.newsletters : [];
}

export async function disconnectBackendGmailAccount(accountId: string): Promise<void> {
  const res = await fetch(`/api/gmail/accounts/${encodeURIComponent(accountId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: buildMutationHeaders(),
  });
  if (!res.ok && res.status !== 404) {
    throw await parseErrorResponse(res, 'Unable to disconnect this Gmail account.');
  }
}

export async function sendMobileOtp(
  countryCode: string,
  phoneNumber: string
): Promise<MobileOtpSendResult> {
  const res = await fetch('/api/auth/mobile/send-otp', {
    method: 'POST',
    credentials: 'include',
    headers: buildMutationHeaders(),
    body: JSON.stringify({ countryCode, phoneNumber }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not send OTP to this mobile number.');
  }
  return (await res.json()) as MobileOtpSendResult;
}

export async function verifyMobileOtp(
  countryCode: string,
  phoneNumber: string,
  otp: string
): Promise<VerifiedMobileInfo> {
  const res = await fetch('/api/auth/mobile/verify-otp', {
    method: 'POST',
    credentials: 'include',
    headers: buildMutationHeaders(),
    body: JSON.stringify({ countryCode, phoneNumber, otp }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'OTP verification failed.');
  }
  return (await res.json()) as VerifiedMobileInfo;
}

export async function disconnectMobileNumber(): Promise<void> {
  const res = await fetch('/api/auth/mobile', {
    method: 'DELETE',
    credentials: 'include',
    headers: buildMutationHeaders(),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not disconnect verified mobile number.');
  }
}
