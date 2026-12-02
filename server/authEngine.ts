import type { NextFunction, Request, Response } from 'express';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  consumeOAuthPendingState,
  consumeRateLimit,
  createOtpChallenge,
  createSessionRecord,
  decryptSecret,
  deleteGmailAccountForUser,
  deleteMobileVerificationByScope,
  findSessionByRawToken,
  getGmailAccountForUser,
  getLatestActiveOtpChallenge,
  getMobileVerificationByScope,
  getUserById,
  hashOtp,
  hashToken,
  incrementOtpAttempts,
  listGmailAccountsForUser,
  markOtpChallengeConsumed,
  maskEmail,
  maskPhone,
  migrateMobileVerificationScope,
  revokeSessionByHash,
  saveOAuthPendingState,
  saveVerifiedMobile,
  timingSafeStringEqual,
  touchSession,
  updateGmailAccountRefreshedTokens,
  updateGmailAccountStatus,
  upsertGmailAccountTokens,
  upsertGoogleUser,
  verifyOtpHash,
  writeAuthAuditLog,
  type GmailAccountRow,
  type SessionRow,
  type UserRow,
} from './authVault.ts';

export const SESSION_COOKIE_NAME = 'vaanisetu_sid';
export const MOBILE_SCOPE_COOKIE_NAME = 'vaanisetu_mobile_tok';

export const GMAIL_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.readonly',
];

export const GMAIL_MODIFY_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';

const SESSION_TTL_DAYS = Math.max(
  1,
  Math.min(90, Number(process.env.SESSION_TTL_DAYS) || 30)
);
const SESSION_IDLE_TIMEOUT_DAYS = Math.max(
  1,
  Math.min(SESSION_TTL_DAYS, Number(process.env.SESSION_IDLE_TIMEOUT_DAYS) || 14)
);

const REMEMBER_ME_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
const SHORT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const IDLE_TIMEOUT_MS = SESSION_IDLE_TIMEOUT_DAYS * 24 * 60 * 60 * 1000;
const SLIDING_TOUCH_INTERVAL_MS = 15 * 60 * 1000;

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_LOCKOUT_MS = 15 * 60 * 1000;

export interface AuthenticatedContext {
  user: UserRow;
  session: SessionRow;
  csrfToken: string;
}

declare global {
  namespace Express {
    interface Request {
      authContext?: AuthenticatedContext;
      sessionExpired?: boolean;
      mobileOwnerScope?: string;
    }
  }
}

function getGoogleOAuthCreds(): { clientId: string; clientSecret: string } | null {
  const clientId = (
    process.env.GOOGLE_OAUTH_CLIENT_ID ||
    process.env.GOOGLE_CLIENT_ID ||
    ''
  ).trim();
  const clientSecret = (
    process.env.GOOGLE_OAUTH_CLIENT_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    ''
  ).trim();
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

type SmsProviderKind = 'twilio_verify' | 'twilio_sms' | 'msg91' | 'none';

function getSmsProviderConfig(): {
  kind: SmsProviderKind;
  twilioSid?: string;
  twilioToken?: string;
  twilioVerifySid?: string;
  twilioFrom?: string;
  msg91Key?: string;
  msg91TemplateId?: string;
} {
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioVerifySid = (process.env.TWILIO_VERIFY_SERVICE_SID || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();

  if (twilioSid && twilioToken && twilioVerifySid) {
    return {
      kind: 'twilio_verify',
      twilioSid,
      twilioToken,
      twilioVerifySid,
    };
  }
  if (twilioSid && twilioToken && twilioFrom) {
    return {
      kind: 'twilio_sms',
      twilioSid,
      twilioToken,
      twilioFrom,
    };
  }

  const msg91Key = (process.env.MSG91_AUTH_KEY || '').trim();
  const msg91TemplateId = (process.env.MSG91_TEMPLATE_ID || '').trim();
  if (msg91Key && msg91TemplateId) {
    return {
      kind: 'msg91',
      msg91Key,
      msg91TemplateId,
    };
  }

  return { kind: 'none' };
}

export function getAppBaseUrl(req?: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (
    envUrl &&
    envUrl !== 'MY_APP_URL' &&
    /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(envUrl)
  ) {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const rawProto =
      (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim().toLowerCase() ||
      (req.secure ? 'https' : 'http');
    const proto = rawProto === 'https' ? 'https' : 'http';
    const rawHost =
      (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
      req.get('host') ||
      '';
    if (rawHost && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
  }
  const port = Number(process.env.PORT) || 3000;
  return `http://127.0.0.1:${port}`;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const fwdProto = (req.headers['x-forwarded-proto'] as string | undefined)?.toLowerCase();
  if (fwdProto && fwdProto.split(',')[0].trim() === 'https') return true;
  const appUrl = (process.env.APP_URL || '').trim().toLowerCase();
  if (appUrl.startsWith('https://')) return true;
  return false;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function buildCookieHeaderValue(params: {
  name: string;
  value: string;
  maxAgeSeconds?: number;
  https: boolean;
}): string {
  const attrs = [
    `${params.name}=${encodeURIComponent(params.value)}`,
    'Path=/',
    'HttpOnly',
  ];
  if (params.maxAgeSeconds !== undefined) {
    attrs.push(`Max-Age=${Math.max(0, Math.floor(params.maxAgeSeconds))}`);
  }
  if (params.https) {
    // Required for AI Studio cross-origin HTTPS iframe preview + third-party cookie partitioning
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

function appendSetCookie(res: Response, cookieStr: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieStr);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

export function emitSessionCookie(
  req: Request,
  res: Response,
  rawToken: string,
  rememberMe: boolean,
  ttlMs: number
): void {
  appendSetCookie(
    res,
    buildCookieHeaderValue({
      name: SESSION_COOKIE_NAME,
      value: rawToken,
      maxAgeSeconds: rememberMe ? Math.ceil(ttlMs / 1000) : undefined,
      https: isHttpsRequest(req),
    })
  );
}

export function clearSessionCookie(req: Request, res: Response): void {
  appendSetCookie(
    res,
    buildCookieHeaderValue({
      name: SESSION_COOKIE_NAME,
      value: '',
      maxAgeSeconds: 0,
      https: isHttpsRequest(req),
    })
  );
}

export function emitMobileDeviceCookie(req: Request, res: Response, rawToken: string): void {
  appendSetCookie(
    res,
    buildCookieHeaderValue({
      name: MOBILE_SCOPE_COOKIE_NAME,
      value: rawToken,
      maxAgeSeconds: 30 * 24 * 60 * 60,
      https: isHttpsRequest(req),
    })
  );
}

export function getAuthConfigStatus(req?: Request) {
  const google = getGoogleOAuthCreds();
  const sms = getSmsProviderConfig();
  const baseUrl = getAppBaseUrl(req);
  return {
    googleOAuthConfigured: Boolean(google),
    smsOtpConfigured: sms.kind !== 'none',
    smsProvider: sms.kind,
    redirectUri: `${baseUrl}/api/auth/google/callback`,
    sessionPolicy: {
      maxAgeDays: SESSION_TTL_DAYS,
      idleTimeoutDays: SESSION_IDLE_TIMEOUT_DAYS,
      slidingRenewal: true,
    },
  };
}

export function resolveSessionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const rawSid = cookies[SESSION_COOKIE_NAME];
  const rawMobileTok = cookies[MOBILE_SCOPE_COOKIE_NAME];

  if (rawSid) {
    const session = findSessionByRawToken(rawSid);
    const now = Date.now();
    if (
      session &&
      !session.revoked_at &&
      now < session.expires_at &&
      now < session.max_expires_at &&
      now - session.last_active_at < IDLE_TIMEOUT_MS
    ) {
      const user = getUserById(session.user_id);
      if (user) {
        if (now - session.last_active_at > SLIDING_TOUCH_INTERVAL_MS) {
          const baseTtl = session.remember_me ? REMEMBER_ME_TTL_MS : SHORT_SESSION_TTL_MS;
          const nextExpires = Math.min(session.max_expires_at, now + baseTtl);
          touchSession({
            idHash: session.id_hash,
            lastActiveAt: now,
            expiresAt: nextExpires,
          });
          session.last_active_at = now;
          session.expires_at = nextExpires;
          if (session.remember_me) {
            emitSessionCookie(req, res, rawSid, true, nextExpires - now);
          }
        }
        req.authContext = {
          user,
          session,
          csrfToken: session.csrf_token,
        };
        req.mobileOwnerScope = `user:${user.id}`;
        if (rawMobileTok) {
          migrateMobileVerificationScope(`dev:${hashToken(rawMobileTok)}`, `user:${user.id}`, user.id);
        }
        next();
        return;
      }
    }

    // Cookie was present but invalid/expired/revoked -> clear stale cookie & flag expiry
    req.sessionExpired = true;
    clearSessionCookie(req, res);
  }

  if (rawMobileTok) {
    req.mobileOwnerScope = `dev:${hashToken(rawMobileTok)}`;
  }

  next();
}

export function requireCsrfAndOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const hostHeader = (
    (req.headers['x-forwarded-host'] as string | undefined) ||
    req.get('host') ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const appHost = (() => {
        try {
          return new URL(getAppBaseUrl(req)).host.toLowerCase();
        } catch {
          return '';
        }
      })();
      if (originHost !== hostHeader && (!appHost || originHost !== appHost)) {
        res.status(403).json({ error: 'Cross-origin request rejected.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  if (req.authContext) {
    const csrfHeader = String(req.headers['x-csrf-token'] || '');
    if (!csrfHeader || !timingSafeStringEqual(csrfHeader, req.authContext.csrfToken)) {
      res.status(403).json({
        code: 'CSRF_INVALID',
        error: 'Security verification failed. Please refresh the page and try again.',
      });
      return;
    }
  } else {
    const reqWith = String(req.headers['x-requested-with'] || '');
    if (reqWith !== 'VaaniSetu') {
      res.status(403).json({ error: 'Missing required security header.' });
      return;
    }
  }

  next();
}

export function requireAuthenticatedSession(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.authContext) {
    res.status(401).json({
      code: req.sessionExpired ? 'SESSION_EXPIRED' : 'UNAUTHENTICATED',
      error: req.sessionExpired
        ? 'Your VaaniSetu session has expired. Please sign in with Google again.'
        : 'Please sign in with Google to access your connected accounts.',
    });
    return;
  }
  next();
}

export function serializeGmailAccountForClient(row: GmailAccountRow) {
  const scopeList = row.scopes ? row.scopes.split(/\s+/).filter(Boolean) : [];
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name ?? undefined,
    slotName: 'oauth_backend',
    status: row.status,
    permissionStatus: row.permission_status,
    hasRefreshToken: Boolean(row.has_refresh_token),
    scopes: scopeList,
    canModifyGmail: scopeList.includes(GMAIL_MODIFY_SCOPE),
    isLoading: false,
    error: row.last_error,
    emailCount: row.email_count,
    newsletterCount: row.newsletter_count,
    lastSyncedAtIso: row.last_synced_at ?? undefined,
    lastSyncedLabel: row.last_synced_label ?? undefined,
    connectedAtIso: row.connected_at,
  };
}

export function buildSessionPayload(req: Request) {
  const mobileScope = req.mobileOwnerScope;
  const mobileRow = mobileScope ? getMobileVerificationByScope(mobileScope) : null;
  const mobilePayload =
    mobileRow && mobileRow.verified === 1
      ? {
          verified: true,
          countryCode: mobileRow.country_code,
          nationalNumber: mobileRow.national_number,
          e164Phone: mobileRow.e164_phone,
          maskedPhone: mobileRow.masked_phone,
          verifiedAtIso: mobileRow.verified_at ?? undefined,
        }
      : null;

  if (!req.authContext) {
    return {
      authenticated: false,
      sessionExpired: Boolean(req.sessionExpired),
      user: null,
      session: null,
      csrfToken: null,
      gmailAccounts: [],
      mobileVerification: mobilePayload,
    };
  }

  const { user, session, csrfToken } = req.authContext;
  const accounts = listGmailAccountsForUser(user.id).map(serializeGmailAccountForClient);

  return {
    authenticated: true,
    sessionExpired: false,
    user: {
      id: user.id,
      email: user.primary_email,
      displayName: user.display_name ?? undefined,
    },
    session: {
      rememberMe: Boolean(session.remember_me),
      createdAtIso: new Date(session.created_at).toISOString(),
      lastActiveAtIso: new Date(session.last_active_at).toISOString(),
      expiresAtIso: new Date(session.expires_at).toISOString(),
    },
    csrfToken,
    gmailAccounts: accounts,
    mobileVerification: mobilePayload,
  };
}

export function buildGoogleAuthorizationUrl(params: {
  req: Request;
  purpose: 'login' | 'connect_gmail' | 'reconnect_gmail';
  rememberMe: boolean;
  expectedAccountId?: string | null;
  loginHint?: string | null;
  scopeMode?: 'readonly' | 'modify';
}): { ok: true; url: string } | { ok: false; status: number; code: string; error: string } {
  const creds = getGoogleOAuthCreds();
  if (!creds) {
    const redirectUri = `${getAppBaseUrl(params.req)}/api/auth/google/callback`;
    return {
      ok: false,
      status: 503,
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
      error: `Google OAuth 2.0 server credentials are not configured yet. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in Settings > Secrets and add ${redirectUri} as an Authorized Redirect URI in Google Cloud Console.`,
    };
  }

  const clientIp = params.req.ip || 'unknown';
  const rate = consumeRateLimit(`oauth_init:${clientIp}`, 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: `Too many authentication attempts. Please try again in ${rate.retryAfterSeconds}s.`,
    };
  }

  const state = randomBytes(24).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  const redirectUri = `${getAppBaseUrl(params.req)}/api/auth/google/callback`;

  const cookies = parseCookies(params.req.headers.cookie);
  const rawMobileTok = cookies[MOBILE_SCOPE_COOKIE_NAME];
  const mobileScopeHash = rawMobileTok ? hashToken(rawMobileTok) : null;

  saveOAuthPendingState({
    state,
    code_verifier_enc: codeVerifier, // short-lived 10m PKCE verifier; encrypted inside vault
    user_id: params.req.authContext?.user.id ?? null,
    purpose: params.purpose,
    expected_account_id: params.expectedAccountId ?? null,
    login_hint: params.loginHint ?? null,
    redirect_uri: redirectUri,
    remember_me: params.rememberMe ? 1 : 0,
    mobile_scope_hash: mobileScopeHash,
    expires_at: Date.now() + 10 * 60 * 1000,
  });

  const requestedScopes =
    params.scopeMode === 'modify'
      ? [...GMAIL_SCOPES, GMAIL_MODIFY_SCOPE]
      : GMAIL_SCOPES;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', creds.clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', requestedScopes.join(' '));
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set(
    'prompt',
    params.loginHint ? 'consent' : 'select_account consent'
  );
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  if (params.loginHint) {
    authUrl.searchParams.set('login_hint', params.loginHint);
  }

  return { ok: true, url: authUrl.toString() };
}

export async function revokeGoogleTokenBestEffort(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }).toString(),
    });
  } catch {
    // Best-effort revocation; local deletion still proceeds
  }
}

function escapeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function renderOAuthPopupHtml(
  payload: Record<string, unknown>,
  targetOrigin?: string
): string {
  const safeJson = escapeJsonForInlineScript(payload);
  const resolvedOrigin = (() => {
    if (targetOrigin) {
      try {
        return new URL(targetOrigin).origin;
      } catch {
        // fallback below
      }
    }
    return '';
  })();
  const safeOriginJson = escapeJsonForInlineScript(resolvedOrigin);
  const title = payload.ok ? 'Google Account Connected' : 'Google Authentication';
  const heading = payload.ok
    ? 'Authentication Successful'
    : 'Google Connection Not Completed';
  const detail =
    typeof payload.error === 'string' && payload.error
      ? payload.error
      : 'Returning you to VaaniSetu...';
  const safeDetail = detail
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · VaaniSetu</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
    .card { max-width: 420px; width: 100%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.08); text-align: center; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 16px; }
    button { background: #0f766e; color: #fff; border: 0; border-radius: 12px; padding: 10px 18px; font-weight: 700; font-size: 14px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${heading}</h1>
    <p>${safeDetail}</p>
    <button type="button" onclick="window.close()">Close Window</button>
  </div>
  <script>
    (function() {
      var data = ${safeJson};
      var targetOrigin = ${safeOriginJson} || window.location.origin;
      try {
        if (window.opener && !window.opener.closed && targetOrigin) {
          window.opener.postMessage(data, targetOrigin);
        }
      } catch (e) {}
      setTimeout(function() {
        try { window.close(); } catch (e) {}
      }, ${payload.ok ? 350 : 1800});
    })();
  </script>
</body>
</html>`;
}

export async function processGoogleOAuthCallback(req: Request, res: Response): Promise<void> {
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const popupTargetOrigin = getAppBaseUrl(req);

  if (oauthError) {
    if (state) {
      consumeOAuthPendingState(state);
    }
    const friendly =
      oauthError === 'access_denied'
        ? 'Google permission was rejected or cancelled. No Gmail account was connected.'
        : `Google authentication failed (${oauthError}). Please try again.`;
    writeAuthAuditLog({
      userId: req.authContext?.user.id ?? null,
      eventType: 'google_oauth_callback',
      success: false,
      detail: oauthError,
    });
    res.status(200).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: false,
          code: oauthError,
          error: friendly,
        },
        popupTargetOrigin
      )
    );
    return;
  }

  if (!state || !code) {
    res.status(400).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: false,
          code: 'missing_params',
          error: 'Incomplete OAuth response from Google. Please try connecting again.',
        },
        popupTargetOrigin
      )
    );
    return;
  }

  const pending = consumeOAuthPendingState(state);
  if (!pending) {
    writeAuthAuditLog({
      eventType: 'google_oauth_state_invalid',
      success: false,
      detail: 'Invalid or expired OAuth state',
    });
    res.status(400).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: false,
          code: 'invalid_state',
          error: 'Authentication session expired or invalid. Please close this window and try again.',
        },
        popupTargetOrigin
      )
    );
    return;
  }

  const verifiedPopupOrigin = (() => {
    try {
      return new URL(pending.redirect_uri).origin;
    } catch {
      return popupTargetOrigin;
    }
  })();

  const creds = getGoogleOAuthCreds();
  if (!creds) {
    res.status(503).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: false,
          code: 'not_configured',
          error: 'Google OAuth credentials are not configured on the server.',
        },
        verifiedPopupOrigin
      )
    );
    return;
  }

  try {
    // 1. Exchange authorization code + PKCE verifier for access + refresh tokens on backend
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        redirect_uri: pending.redirect_uri,
        grant_type: 'authorization_code',
        code_verifier: pending.code_verifier_enc,
      }).toString(),
    });

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      token_type?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      const errCode = tokenData.error || 'token_exchange_failed';
      writeAuthAuditLog({
        userId: pending.user_id,
        eventType: 'google_token_exchange',
        success: false,
        detail: errCode,
      });
      res.status(200).send(
        renderOAuthPopupHtml(
          {
            type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
            ok: false,
            code: errCode,
            error:
              tokenData.error_description ||
              'Could not exchange Google authorization code. Please try again.',
          },
          verifiedPopupOrigin
        )
      );
      return;
    }

    const grantedScopes = String(tokenData.scope || '');
    const grantedScopeList = grantedScopes.split(/\s+/);
    const hasGmailReadScope = grantedScopeList.some(
      (s) =>
        s === 'https://www.googleapis.com/auth/gmail.readonly' ||
        s === GMAIL_MODIFY_SCOPE
    );

    if (!hasGmailReadScope && pending.purpose !== 'login') {
      await revokeGoogleTokenBestEffort(tokenData.refresh_token || tokenData.access_token);
      writeAuthAuditLog({
        userId: pending.user_id,
        eventType: 'google_scope_denied',
        success: false,
        detail: 'gmail.readonly permission not granted',
      });
      res.status(200).send(
        renderOAuthPopupHtml(
          {
            type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
            ok: false,
            code: 'scope_missing',
            error:
              'Read-Only Gmail permission was not checked on the Google consent screen. Please check the Gmail access box and try again.',
          },
          verifiedPopupOrigin
        )
      );
      return;
    }

    // 2. Verify Google account identity using UserInfo endpoint
    const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userInfoRes.ok) {
      throw new Error('Could not retrieve verified Google profile information.');
    }
    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.sub || !profile.email) {
      throw new Error('Google profile did not include a verified email address.');
    }

    // 3. Establish or reuse VaaniSetu authenticated user + rotate session (anti-fixation)
    let targetUser: UserRow | null =
      pending.purpose !== 'login' && pending.user_id ? getUserById(pending.user_id) : null;
    if (!targetUser) {
      targetUser = upsertGoogleUser({
        googleSub: profile.sub,
        email: profile.email,
        displayName: profile.name ?? null,
      });
    }

    if (pending.mobile_scope_hash) {
      migrateMobileVerificationScope(
        `dev:${pending.mobile_scope_hash}`,
        `user:${targetUser.id}`,
        targetUser.id
      );
    }

    // Store encrypted Gmail tokens if Gmail permission was granted
    let connectedAccount: GmailAccountRow | null = null;
    if (hasGmailReadScope) {
      connectedAccount = upsertGmailAccountTokens({
        userId: targetUser.id,
        googleSub: profile.sub,
        email: profile.email,
        displayName: profile.name ?? null,
        scopes: grantedScopes,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token ?? null,
        expiresInSeconds: Number(tokenData.expires_in) || 3500,
        expectedAccountId: pending.expected_account_id,
      });
    }

    // Mint/rotate VaaniSetu session if user was not signed in yet OR purpose is login
    if (!req.authContext || req.authContext.user.id !== targetUser.id || pending.purpose === 'login') {
      const cookies = parseCookies(req.headers.cookie);
      const prevRaw = cookies[SESSION_COOKIE_NAME];
      const rememberMe = Boolean(pending.remember_me);
      const ttlMs = rememberMe ? REMEMBER_ME_TTL_MS : SHORT_SESSION_TTL_MS;
      const { rawToken } = createSessionRecord({
        userId: targetUser.id,
        rememberMe,
        ttlMs,
        maxAbsoluteTtlMs: REMEMBER_ME_TTL_MS,
        userAgent: req.headers['user-agent'] || null,
        revokePreviousHash: prevRaw ? hashToken(prevRaw) : null,
      });
      emitSessionCookie(req, res, rawToken, rememberMe, ttlMs);
    }

    writeAuthAuditLog({
      userId: targetUser.id,
      eventType: `google_${pending.purpose}`,
      targetHint: maskEmail(profile.email),
      success: true,
      detail: connectedAccount
        ? `refresh_token=${connectedAccount.has_refresh_token ? 'stored' : 'absent'}`
        : 'session_login',
    });

    res.status(200).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: true,
          purpose: pending.purpose,
          accountId: connectedAccount?.id ?? null,
          email: profile.email,
        },
        verifiedPopupOrigin
      )
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unexpected authentication error with Google.';
    writeAuthAuditLog({
      userId: pending.user_id,
      eventType: 'google_oauth_callback',
      success: false,
      detail: msg.slice(0, 120),
    });
    res.status(200).send(
      renderOAuthPopupHtml(
        {
          type: 'VAANISETU_GOOGLE_OAUTH_RESULT',
          ok: false,
          code: 'oauth_error',
          error: msg,
        },
        verifiedPopupOrigin
      )
    );
  }
}

// Single-flight refresh lock to prevent concurrent refresh storms per Gmail account
const inflightTokenRefreshes = new Map<string, Promise<string>>();

export class BackendGmailTokenError extends Error {
  status: number;
  code: 'SESSION_EXPIRED' | 'REVOKED' | 'NOT_FOUND' | 'NETWORK_ERROR' | 'NOT_CONFIGURED';
  constructor(
    message: string,
    code: 'SESSION_EXPIRED' | 'REVOKED' | 'NOT_FOUND' | 'NETWORK_ERROR' | 'NOT_CONFIGURED',
    status = 401
  ) {
    super(message);
    this.name = 'BackendGmailTokenError';
    this.code = code;
    this.status = status;
  }
}

export async function getValidGmailAccessToken(
  userId: string,
  accountId: string,
  options?: { forceRefresh?: boolean }
): Promise<{ accessToken: string; account: GmailAccountRow }> {
  const account = getGmailAccountForUser(userId, accountId);
  if (!account) {
    throw new BackendGmailTokenError('Connected Gmail account not found.', 'NOT_FOUND', 404);
  }

  if (account.status === 'revoked' || account.permission_status === 'revoked') {
    throw new BackendGmailTokenError(
      'Gmail permissions were revoked. Please reconnect this Gmail account.',
      'REVOKED',
      401
    );
  }

  const now = Date.now();
  const currentAccess = decryptSecret(account.access_token_enc);
  if (
    !options?.forceRefresh &&
    currentAccess &&
    account.token_expires_at &&
    now < account.token_expires_at - 60_000
  ) {
    return { accessToken: currentAccess, account };
  }

  const refreshToken = decryptSecret(account.refresh_token_enc);
  if (!refreshToken) {
    updateGmailAccountStatus({
      userId,
      accountId,
      status: 'session_expired',
      permissionStatus: 'expired',
      clearTokens: true,
      lastError: 'Google authorization expired and no offline refresh token is active. Please reconnect this Gmail account.',
    });
    throw new BackendGmailTokenError(
      'Google authorization expired. Please reconnect this Gmail account.',
      'SESSION_EXPIRED',
      401
    );
  }

  const creds = getGoogleOAuthCreds();
  if (!creds) {
    throw new BackendGmailTokenError(
      'Google OAuth credentials are not configured on the server.',
      'NOT_CONFIGURED',
      503
    );
  }

  const lockKey = `${userId}:${accountId}`;
  const existingFlight = inflightTokenRefreshes.get(lockKey);
  if (existingFlight) {
    const freshToken = await existingFlight;
    const updatedAcc = getGmailAccountForUser(userId, accountId) ?? account;
    return { accessToken: freshToken, account: updatedAcc };
  }

  const refreshPromise = (async (): Promise<string> => {
    let tokenRes: globalThis.Response;
    try {
      tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }).toString(),
      });
    } catch {
      updateGmailAccountStatus({
        userId,
        accountId,
        status: 'error',
        clearTokens: false, // Keep refresh token on transient network outage!
        lastError: 'Network issue while refreshing Gmail access. Tap Refresh Emails to retry.',
      });
      throw new BackendGmailTokenError(
        'Network error while refreshing Gmail token. Check your connection and retry.',
        'NETWORK_ERROR',
        503
      );
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      const errType = tokenJson.error || '';
      const isRevokedOrInvalid =
        errType === 'invalid_grant' || errType === 'unauthorized_client';

      if (isRevokedOrInvalid) {
        const isRevokedMsg = /revoked|expired/i.test(tokenJson.error_description || '');
        const nextStatus = isRevokedMsg ? 'revoked' : 'session_expired';
        updateGmailAccountStatus({
          userId,
          accountId,
          status: nextStatus,
          permissionStatus: isRevokedMsg ? 'revoked' : 'expired',
          clearTokens: true,
          lastError:
            'Google authorization was revoked or expired. Please reconnect this Gmail account.',
        });
        writeAuthAuditLog({
          userId,
          eventType: 'gmail_token_refresh',
          targetHint: maskEmail(account.email),
          success: false,
          detail: errType,
        });
        throw new BackendGmailTokenError(
          'Google permissions were revoked or expired. Please reconnect this Gmail account.',
          isRevokedMsg ? 'REVOKED' : 'SESSION_EXPIRED',
          401
        );
      }

      updateGmailAccountStatus({
        userId,
        accountId,
        status: 'error',
        clearTokens: false,
        lastError:
          tokenJson.error_description || 'Temporary error refreshing Gmail access. Please retry.',
      });
      throw new BackendGmailTokenError(
        'Temporary error refreshing Gmail access.',
        'NETWORK_ERROR',
        502
      );
    }

    updateGmailAccountRefreshedTokens({
      userId,
      accountId,
      accessToken: tokenJson.access_token,
      expiresInSeconds: Number(tokenJson.expires_in) || 3500,
      rotatedRefreshToken: tokenJson.refresh_token ?? null,
      scopes: tokenJson.scope ?? null,
    });

    writeAuthAuditLog({
      userId,
      eventType: 'gmail_token_refresh',
      targetHint: maskEmail(account.email),
      success: true,
      detail: tokenJson.refresh_token ? 'rotated_refresh_token' : 'access_refreshed',
    });

    return tokenJson.access_token;
  })();

  inflightTokenRefreshes.set(lockKey, refreshPromise);
  try {
    const freshToken = await refreshPromise;
    const updatedAcc = getGmailAccountForUser(userId, accountId) ?? account;
    return { accessToken: freshToken, account: updatedAcc };
  } finally {
    if (inflightTokenRefreshes.get(lockKey) === refreshPromise) {
      inflightTokenRefreshes.delete(lockKey);
    }
  }
}

export async function disconnectGmailAccountForUser(
  userId: string,
  accountId: string
): Promise<{ removed: boolean; email?: string }> {
  const account = getGmailAccountForUser(userId, accountId);
  if (!account) {
    return { removed: false };
  }
  const refresh = decryptSecret(account.refresh_token_enc);
  const access = decryptSecret(account.access_token_enc);
  await revokeGoogleTokenBestEffort(refresh || access);
  const removed = deleteGmailAccountForUser(userId, accountId);
  writeAuthAuditLog({
    userId,
    eventType: 'gmail_disconnect',
    targetHint: maskEmail(account.email),
    success: removed,
  });
  return { removed, email: account.email };
}

export function validateAndNormalizePhone(
  rawCountryCode: string,
  rawNumber: string
):
  | {
      ok: true;
      countryCode: string;
      nationalNumber: string;
      e164Phone: string;
      maskedPhone: string;
    }
  | { ok: false; error: string } {
  const ccDigits = rawCountryCode.replace(/[^\d]/g, '');
  if (!ccDigits || ccDigits.length > 4) {
    return { ok: false, error: 'Please select a valid country calling code.' };
  }
  const countryCode = `+${ccDigits}`;
  const nationalDigits = rawNumber.replace(/[^\d]/g, '').replace(/^0+/, '');

  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(nationalDigits)) {
      return {
        ok: false,
        error: 'Please enter a valid 10-digit Indian mobile number.',
      };
    }
  } else if (nationalDigits.length < 6 || nationalDigits.length > 14) {
    return {
      ok: false,
      error: 'Please enter a valid mobile number (6 to 14 digits).',
    };
  }

  const e164Phone = `${countryCode}${nationalDigits}`;
  return {
    ok: true,
    countryCode,
    nationalNumber: nationalDigits,
    e164Phone,
    maskedPhone: maskPhone(e164Phone),
  };
}

function ensureMobileOwnerScope(req: Request, res: Response): string {
  if (req.authContext) {
    return `user:${req.authContext.user.id}`;
  }
  if (req.mobileOwnerScope) {
    return req.mobileOwnerScope;
  }
  const rawToken = randomBytes(24).toString('base64url');
  emitMobileDeviceCookie(req, res, rawToken);
  const scope = `dev:${hashToken(rawToken)}`;
  req.mobileOwnerScope = scope;
  return scope;
}

export async function handleSendMobileOtp(req: Request, res: Response): Promise<void> {
  const { countryCode = '+91', phoneNumber = '' } = req.body as {
    countryCode?: string;
    phoneNumber?: string;
  };

  const validated = validateAndNormalizePhone(String(countryCode), String(phoneNumber));
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  const provider = getSmsProviderConfig();
  if (provider.kind === 'none') {
    res.status(503).json({
      code: 'SMS_PROVIDER_NOT_CONFIGURED',
      error:
        'Real SMS verification provider is not configured on the server yet. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VERIFY_SERVICE_SID (or TWILIO_FROM_NUMBER / MSG91_AUTH_KEY) in Settings > Secrets.',
    });
    return;
  }

  const ownerScope = ensureMobileOwnerScope(req, res);
  const clientIp = req.ip || 'unknown';

  const ipLimit = consumeRateLimit(`otp_send_ip:${clientIp}`, 12, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    res.status(429).json({
      code: 'RATE_LIMITED',
      retryAfterSeconds: ipLimit.retryAfterSeconds,
      error: `Too many OTP requests from this network. Please wait ${ipLimit.retryAfterSeconds}s.`,
    });
    return;
  }

  const phoneLimit = consumeRateLimit(
    `otp_send_phone:${validated.e164Phone}`,
    4,
    15 * 60 * 1000
  );
  if (!phoneLimit.allowed) {
    res.status(429).json({
      code: 'RATE_LIMITED',
      retryAfterSeconds: phoneLimit.retryAfterSeconds,
      error: `Too many OTP requests for this mobile number. Please wait ${phoneLimit.retryAfterSeconds}s.`,
    });
    return;
  }

  const existingChallenge = getLatestActiveOtpChallenge(ownerScope, validated.e164Phone);
  const now = Date.now();
  if (existingChallenge) {
    if (existingChallenge.locked_until && now < existingChallenge.locked_until) {
      const waitSec = Math.max(1, Math.ceil((existingChallenge.locked_until - now) / 1000));
      res.status(429).json({
        code: 'OTP_LOCKED',
        retryAfterSeconds: waitSec,
        error: `Too many failed attempts. Please wait ${Math.ceil(waitSec / 60)} minute(s) before requesting a new OTP.`,
      });
      return;
    }
    if (now < existingChallenge.resend_available_at) {
      const cooldownSec = Math.max(
        1,
        Math.ceil((existingChallenge.resend_available_at - now) / 1000)
      );
      res.status(429).json({
        code: 'RESEND_COOLDOWN',
        cooldownRemainingSeconds: cooldownSec,
        error: `Please wait ${cooldownSec} seconds before requesting another OTP.`,
      });
      return;
    }
  }

  const salt = randomBytes(16).toString('hex');
  let otpHmac: string | null = null;

  try {
    if (provider.kind === 'twilio_verify') {
      const basic = Buffer.from(`${provider.twilioSid}:${provider.twilioToken}`).toString('base64');
      const twRes = await fetch(
        `https://verify.twilio.com/v2/Services/${encodeURIComponent(provider.twilioVerifySid!)}/Verifications`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: validated.e164Phone,
            Channel: 'sms',
          }).toString(),
        }
      );
      if (!twRes.ok) {
        const errBody = (await twRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message || `SMS verification provider returned ${twRes.status}.`);
      }
    } else if (provider.kind === 'twilio_sms') {
      const otpCode = String(randomInt(100000, 1000000));
      otpHmac = hashOtp(otpCode, salt, validated.e164Phone);
      const basic = Buffer.from(`${provider.twilioSid}:${provider.twilioToken}`).toString('base64');
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(provider.twilioSid!)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: validated.e164Phone,
            From: provider.twilioFrom!,
            Body: `Your VaaniSetu verification code is ${otpCode}. It expires in 5 minutes. Never share this OTP with anyone.`,
          }).toString(),
        }
      );
      if (!twRes.ok) {
        const errBody = (await twRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message || `Twilio SMS failed (${twRes.status}).`);
      }
    } else if (provider.kind === 'msg91') {
      const otpCode = String(randomInt(100000, 1000000));
      otpHmac = hashOtp(otpCode, salt, validated.e164Phone);
      const msgRes = await fetch('https://control.msg91.com/api/v5/otp', {
        method: 'POST',
        headers: {
          authkey: provider.msg91Key!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: provider.msg91TemplateId!,
          mobile: validated.e164Phone.replace(/^\+/, ''),
          otp: otpCode,
          otp_expiry: 5,
        }),
      });
      if (!msgRes.ok) {
        throw new Error(`MSG91 SMS gateway returned ${msgRes.status}.`);
      }
    }

    const expiresAt = now + OTP_EXPIRY_MS;
    const resendAvailableAt = now + OTP_RESEND_COOLDOWN_MS;
    const challenge = createOtpChallenge({
      ownerScope,
      e164Phone: validated.e164Phone,
      countryCode: validated.countryCode,
      nationalNumber: validated.nationalNumber,
      otpHmac,
      salt,
      provider: provider.kind,
      maxAttempts: OTP_MAX_ATTEMPTS,
      expiresAt,
      resendAvailableAt,
    });

    writeAuthAuditLog({
      userId: req.authContext?.user.id ?? null,
      eventType: 'mobile_otp_sent',
      targetHint: validated.maskedPhone,
      success: true,
      detail: `provider=${provider.kind}`,
    });

    res.json({
      challengeId: challenge.id,
      maskedPhone: validated.maskedPhone,
      e164Phone: validated.e164Phone,
      expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
      maxAttempts: OTP_MAX_ATTEMPTS,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to send verification SMS.';
    writeAuthAuditLog({
      userId: req.authContext?.user.id ?? null,
      eventType: 'mobile_otp_sent',
      targetHint: validated.maskedPhone,
      success: false,
      detail: msg.slice(0, 120),
    });
    res.status(502).json({
      code: 'SMS_DELIVERY_FAILED',
      error: `Could not send verification SMS: ${msg}`,
    });
  }
}

export async function handleVerifyMobileOtp(req: Request, res: Response): Promise<void> {
  const { countryCode = '+91', phoneNumber = '', otp = '' } = req.body as {
    countryCode?: string;
    phoneNumber?: string;
    otp?: string;
  };

  const validated = validateAndNormalizePhone(String(countryCode), String(phoneNumber));
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  const cleanOtp = String(otp).replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanOtp)) {
    res.status(400).json({ error: 'Please enter the valid 6-digit OTP sent to your mobile.' });
    return;
  }

  const ownerScope = req.authContext
    ? `user:${req.authContext.user.id}`
    : req.mobileOwnerScope;
  if (!ownerScope) {
    res.status(400).json({
      code: 'NO_ACTIVE_CHALLENGE',
      error: 'No active OTP session found. Please request a new OTP.',
    });
    return;
  }

  const clientIp = req.ip || 'unknown';
  const ipRate = consumeRateLimit(`otp_verify_ip:${clientIp}`, 30, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    res.status(429).json({
      code: 'RATE_LIMITED',
      retryAfterSeconds: ipRate.retryAfterSeconds,
      error: `Too many verification attempts. Please wait ${ipRate.retryAfterSeconds}s.`,
    });
    return;
  }

  const challenge = getLatestActiveOtpChallenge(ownerScope, validated.e164Phone);
  if (!challenge) {
    res.status(400).json({
      code: 'NO_ACTIVE_CHALLENGE',
      error: 'No pending OTP found for this mobile number. Please tap Send OTP.',
    });
    return;
  }

  const now = Date.now();
  if (challenge.locked_until && now < challenge.locked_until) {
    const waitMin = Math.max(1, Math.ceil((challenge.locked_until - now) / 60000));
    res.status(423).json({
      code: 'OTP_LOCKED',
      error: `Maximum OTP attempts reached. Please wait about ${waitMin} minute(s) and request a new OTP.`,
    });
    return;
  }

  if (now > challenge.expires_at) {
    markOtpChallengeConsumed(challenge.id);
    res.status(410).json({
      code: 'OTP_EXPIRED',
      error: 'This OTP has expired after 5 minutes. Please request a new OTP.',
    });
    return;
  }

  if (challenge.attempts >= challenge.max_attempts) {
    res.status(423).json({
      code: 'MAX_ATTEMPTS_EXCEEDED',
      error: 'Too many incorrect OTP attempts. Please request a new OTP.',
    });
    return;
  }

  let matched = false;
  if (challenge.provider === 'twilio_verify') {
    const provider = getSmsProviderConfig();
    if (provider.kind !== 'twilio_verify') {
      res.status(503).json({ error: 'SMS verification provider configuration changed.' });
      return;
    }
    try {
      const basic = Buffer.from(`${provider.twilioSid}:${provider.twilioToken}`).toString('base64');
      const checkRes = await fetch(
        `https://verify.twilio.com/v2/Services/${encodeURIComponent(provider.twilioVerifySid!)}/VerificationCheck`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: validated.e164Phone,
            Code: cleanOtp,
          }).toString(),
        }
      );
      const checkJson = (await checkRes.json().catch(() => ({}))) as { status?: string };
      matched = checkRes.ok && checkJson.status === 'approved';
    } catch {
      res.status(502).json({
        code: 'SMS_VERIFY_FAILED',
        error: 'Unable to reach SMS verification service. Please try again.',
      });
      return;
    }
  } else {
    if (!challenge.otp_hmac) {
      res.status(400).json({ error: 'Invalid OTP challenge state. Please request a new OTP.' });
      return;
    }
    matched = verifyOtpHash(cleanOtp, challenge.salt, validated.e164Phone, challenge.otp_hmac);
  }

  if (!matched) {
    const nextAttempts = incrementOtpAttempts(
      challenge.id,
      challenge.attempts + 1 >= challenge.max_attempts ? now + OTP_LOCKOUT_MS : null
    );
    const remaining = Math.max(0, challenge.max_attempts - nextAttempts);
    writeAuthAuditLog({
      userId: req.authContext?.user.id ?? null,
      eventType: 'mobile_otp_verify',
      targetHint: validated.maskedPhone,
      success: false,
      detail: `remaining=${remaining}`,
    });
    if (remaining === 0) {
      res.status(423).json({
        code: 'MAX_ATTEMPTS_EXCEEDED',
        attemptsRemaining: 0,
        error: 'Incorrect OTP entered too many times. Please wait and request a new OTP.',
      });
      return;
    }
    res.status(400).json({
      code: 'OTP_INCORRECT',
      attemptsRemaining: remaining,
      error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    });
    return;
  }

  markOtpChallengeConsumed(challenge.id);
  const saved = saveVerifiedMobile({
    ownerScope,
    userId: req.authContext?.user.id ?? null,
    countryCode: validated.countryCode,
    nationalNumber: validated.nationalNumber,
    e164Phone: validated.e164Phone,
    maskedPhone: validated.maskedPhone,
  });

  writeAuthAuditLog({
    userId: req.authContext?.user.id ?? null,
    eventType: 'mobile_otp_verify',
    targetHint: validated.maskedPhone,
    success: true,
  });

  res.json({
    verified: true,
    countryCode: saved.country_code,
    nationalNumber: saved.national_number,
    e164Phone: saved.e164_phone,
    maskedPhone: saved.masked_phone,
    verifiedAtIso: saved.verified_at ?? undefined,
  });
}

export function handleDisconnectMobile(req: Request, res: Response): void {
  const ownerScope = req.authContext
    ? `user:${req.authContext.user.id}`
    : req.mobileOwnerScope;
  if (!ownerScope) {
    res.json({ removed: false });
    return;
  }
  const existing = getMobileVerificationByScope(ownerScope);
  const removed = deleteMobileVerificationByScope(ownerScope);
  writeAuthAuditLog({
    userId: req.authContext?.user.id ?? null,
    eventType: 'mobile_disconnect',
    targetHint: existing?.masked_phone ?? null,
    success: removed,
  });
  res.json({ removed });
}
