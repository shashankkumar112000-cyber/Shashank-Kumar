import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VAULT_DIR = path.resolve(__dirname, '..', '.vaanisetu-data');
const VAULT_DB_PATH = path.join(VAULT_DIR, 'auth.sqlite');

// Process-lifetime random fallback if env secret is not configured (never written to disk, never hardcoded)
const EPHEMERAL_MASTER_SECRET = randomBytes(32);

function getMasterSecretBytes(): Buffer {
  const configured =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    '';
  if (configured.length >= 16) {
    return Buffer.from(configured, 'utf8');
  }
  return EPHEMERAL_MASTER_SECRET;
}

function deriveKey(info: string): Buffer {
  const derived = hkdfSync(
    'sha256',
    getMasterSecretBytes(),
    Buffer.from('vaanisetu-auth-vault-salt-v1', 'utf8'),
    Buffer.from(info, 'utf8'),
    32
  );
  return Buffer.from(derived);
}

export function encryptSecret(plaintext: string): string {
  const key = deriveKey('vaanisetu-aes-256-gcm-v1');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  try {
    const key = deriveKey('vaanisetu-aes-256-gcm-v1');
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const ciphertext = Buffer.from(parts[3], 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function hashOtp(otp: string, salt: string, e164Phone: string): string {
  const hmacKey = deriveKey('vaanisetu-otp-hmac-v1');
  return createHmac('sha256', hmacKey)
    .update(`${salt}:${e164Phone}:${otp}`, 'utf8')
    .digest('hex');
}

export function verifyOtpHash(
  candidateOtp: string,
  salt: string,
  e164Phone: string,
  expectedHex: string
): boolean {
  const candidateHex = hashOtp(candidateOtp, salt, e164Phone);
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function maskPhone(e164Phone: string): string {
  const digits = e164Phone.trim();
  if (digits.length <= 6) return '***';
  return `${digits.slice(0, 3)}******${digits.slice(-4)}`;
}

let dbInstance: DatabaseSync | null = null;

export function getAuthDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(VAULT_DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      google_sub TEXT UNIQUE,
      primary_email TEXT NOT NULL,
      display_name TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      csrf_token TEXT NOT NULL,
      remember_me INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      last_active_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      max_expires_at INTEGER NOT NULL,
      revoked_at INTEGER,
      user_agent_hash TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS oauth_pending_states (
      state TEXT PRIMARY KEY,
      code_verifier_enc TEXT NOT NULL,
      user_id TEXT,
      purpose TEXT NOT NULL,
      expected_account_id TEXT,
      login_hint TEXT,
      redirect_uri TEXT NOT NULL,
      remember_me INTEGER NOT NULL DEFAULT 1,
      mobile_scope_hash TEXT,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gmail_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      google_sub TEXT NOT NULL,
      email TEXT NOT NULL,
      display_name TEXT,
      scopes TEXT NOT NULL,
      permission_status TEXT NOT NULL DEFAULT 'granted',
      status TEXT NOT NULL DEFAULT 'connected',
      access_token_enc TEXT,
      refresh_token_enc TEXT,
      token_expires_at INTEGER,
      has_refresh_token INTEGER NOT NULL DEFAULT 0,
      email_count INTEGER NOT NULL DEFAULT 0,
      newsletter_count INTEGER NOT NULL DEFAULT 0,
      last_synced_at TEXT,
      last_synced_label TEXT,
      connected_at TEXT NOT NULL,
      last_error TEXT,
      updated_at INTEGER NOT NULL,
      UNIQUE(user_id, email),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_gmail_accounts_user_id ON gmail_accounts(user_id);

    CREATE TABLE IF NOT EXISTS mobile_verifications (
      owner_scope TEXT PRIMARY KEY,
      user_id TEXT,
      country_code TEXT NOT NULL,
      national_number TEXT NOT NULL,
      e164_phone TEXT NOT NULL,
      masked_phone TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      owner_scope TEXT NOT NULL,
      e164_phone TEXT NOT NULL,
      country_code TEXT NOT NULL,
      national_number TEXT NOT NULL,
      otp_hmac TEXT,
      salt TEXT NOT NULL,
      provider TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      expires_at INTEGER NOT NULL,
      resend_available_at INTEGER NOT NULL,
      consumed_at INTEGER,
      locked_until INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_otp_owner_phone ON otp_challenges(owner_scope, e164_phone);

    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket_key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      window_reset_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      event_type TEXT NOT NULL,
      target_hint TEXT,
      success INTEGER NOT NULL,
      detail TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created_at ON auth_audit_logs(created_at);
  `);

  dbInstance = db;
  return db;
}

export interface UserRow {
  id: string;
  google_sub: string | null;
  primary_email: string;
  display_name: string | null;
  created_at: number;
  updated_at: number;
}

export interface SessionRow {
  id_hash: string;
  user_id: string;
  csrf_token: string;
  remember_me: number;
  created_at: number;
  last_active_at: number;
  expires_at: number;
  max_expires_at: number;
  revoked_at: number | null;
  user_agent_hash: string | null;
}

export interface OAuthPendingRow {
  state: string;
  code_verifier_enc: string;
  user_id: string | null;
  purpose: 'login' | 'connect_gmail' | 'reconnect_gmail';
  expected_account_id: string | null;
  login_hint: string | null;
  redirect_uri: string;
  remember_me: number;
  mobile_scope_hash: string | null;
  created_at: number;
  expires_at: number;
}

export interface GmailAccountRow {
  id: string;
  user_id: string;
  google_sub: string;
  email: string;
  display_name: string | null;
  scopes: string;
  permission_status: 'granted' | 'revoked' | 'expired';
  status: 'connected' | 'session_expired' | 'revoked' | 'error';
  access_token_enc: string | null;
  refresh_token_enc: string | null;
  token_expires_at: number | null;
  has_refresh_token: number;
  email_count: number;
  newsletter_count: number;
  last_synced_at: string | null;
  last_synced_label: string | null;
  connected_at: string;
  last_error: string | null;
  updated_at: number;
}

export interface MobileVerificationRow {
  owner_scope: string;
  user_id: string | null;
  country_code: string;
  national_number: string;
  e164_phone: string;
  masked_phone: string;
  verified: number;
  verified_at: string | null;
  updated_at: number;
}

export interface OtpChallengeRow {
  id: string;
  owner_scope: string;
  e164_phone: string;
  country_code: string;
  national_number: string;
  otp_hmac: string | null;
  salt: string;
  provider: 'twilio_verify' | 'twilio_sms' | 'msg91';
  attempts: number;
  max_attempts: number;
  expires_at: number;
  resend_available_at: number;
  consumed_at: number | null;
  locked_until: number | null;
  created_at: number;
}

export function writeAuthAuditLog(params: {
  userId?: string | null;
  eventType: string;
  targetHint?: string | null;
  success: boolean;
  detail?: string | null;
}): void {
  try {
    const db = getAuthDb();
    const id = `aud_${randomBytes(10).toString('hex')}`;
    db.prepare(
      `INSERT INTO auth_audit_logs (id, user_id, event_type, target_hint, success, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      params.userId ?? null,
      params.eventType.slice(0, 64),
      params.targetHint ? params.targetHint.slice(0, 120) : null,
      params.success ? 1 : 0,
      params.detail ? params.detail.slice(0, 240) : null,
      Date.now()
    );
  } catch {
    // Audit failure must never crash auth flow
  }
}

export function consumeRateLimit(
  bucketKey: string,
  maxAllowed: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const db = getAuthDb();
  const now = Date.now();
  const row = db
    .prepare('SELECT count, window_reset_at FROM rate_limits WHERE bucket_key = ?')
    .get(bucketKey) as { count: number; window_reset_at: number } | undefined;

  if (!row || now >= row.window_reset_at) {
    const nextReset = now + windowMs;
    db.prepare(
      `INSERT INTO rate_limits (bucket_key, count, window_reset_at)
       VALUES (?, 1, ?)
       ON CONFLICT(bucket_key) DO UPDATE SET count = 1, window_reset_at = excluded.window_reset_at`
    ).run(bucketKey, nextReset);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, maxAllowed - 1),
    };
  }

  if (row.count >= maxAllowed) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((row.window_reset_at - now) / 1000)),
      remaining: 0,
    };
  }

  const nextCount = row.count + 1;
  db.prepare('UPDATE rate_limits SET count = ? WHERE bucket_key = ?').run(nextCount, bucketKey);
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, maxAllowed - nextCount),
  };
}

export function upsertGoogleUser(params: {
  googleSub: string;
  email: string;
  displayName?: string | null;
}): UserRow {
  const db = getAuthDb();
  const now = Date.now();
  const existing = db
    .prepare('SELECT * FROM users WHERE google_sub = ?')
    .get(params.googleSub) as UserRow | undefined;

  if (existing) {
    db.prepare(
      `UPDATE users
       SET primary_email = ?, display_name = COALESCE(?, display_name), updated_at = ?
       WHERE id = ?`
    ).run(params.email, params.displayName ?? null, now, existing.id);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id) as unknown as UserRow;
  }

  const userId = `u_${createHash('sha256').update(params.googleSub).digest('hex').slice(0, 24)}`;
  db.prepare(
    `INSERT INTO users (id, google_sub, primary_email, display_name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, params.googleSub, params.email, params.displayName ?? null, now, now);

  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
}

export function getUserById(userId: string): UserRow | null {
  const db = getAuthDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  return row ?? null;
}

export function createSessionRecord(params: {
  userId: string;
  rememberMe: boolean;
  ttlMs: number;
  maxAbsoluteTtlMs: number;
  userAgent?: string | null;
  revokePreviousHash?: string | null;
}): { rawToken: string; session: SessionRow } {
  const db = getAuthDb();
  const now = Date.now();

  if (params.revokePreviousHash) {
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id_hash = ? AND revoked_at IS NULL').run(
      now,
      params.revokePreviousHash
    );
  }

  const rawToken = randomBytes(32).toString('base64url');
  const idHash = hashToken(rawToken);
  const csrfToken = randomBytes(24).toString('base64url');
  const expiresAt = now + params.ttlMs;
  const maxExpiresAt = now + params.maxAbsoluteTtlMs;
  const uaHash = params.userAgent ? hashToken(params.userAgent) : null;

  db.prepare(
    `INSERT INTO sessions (
      id_hash, user_id, csrf_token, remember_me,
      created_at, last_active_at, expires_at, max_expires_at, revoked_at, user_agent_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    idHash,
    params.userId,
    csrfToken,
    params.rememberMe ? 1 : 0,
    now,
    now,
    expiresAt,
    maxExpiresAt,
    uaHash
  );

  const session = db.prepare('SELECT * FROM sessions WHERE id_hash = ?').get(idHash) as unknown as SessionRow;
  return { rawToken, session };
}

export function findSessionByRawToken(rawToken: string): SessionRow | null {
  const db = getAuthDb();
  const idHash = hashToken(rawToken);
  const row = db.prepare('SELECT * FROM sessions WHERE id_hash = ?').get(idHash) as
    | SessionRow
    | undefined;
  return row ?? null;
}

export function touchSession(params: {
  idHash: string;
  lastActiveAt: number;
  expiresAt: number;
}): void {
  const db = getAuthDb();
  db.prepare('UPDATE sessions SET last_active_at = ?, expires_at = ? WHERE id_hash = ?').run(
    params.lastActiveAt,
    params.expiresAt,
    params.idHash
  );
}

export function revokeSessionByHash(idHash: string): void {
  const db = getAuthDb();
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id_hash = ? AND revoked_at IS NULL').run(
    Date.now(),
    idHash
  );
}

export function saveOAuthPendingState(row: Omit<OAuthPendingRow, 'created_at'>): void {
  const db = getAuthDb();
  const now = Date.now();
  db.prepare('DELETE FROM oauth_pending_states WHERE expires_at < ?').run(now);
  db.prepare(
    `INSERT INTO oauth_pending_states (
      state, code_verifier_enc, user_id, purpose, expected_account_id,
      login_hint, redirect_uri, remember_me, mobile_scope_hash, created_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.state,
    row.code_verifier_enc,
    row.user_id ?? null,
    row.purpose,
    row.expected_account_id ?? null,
    row.login_hint ?? null,
    row.redirect_uri,
    row.remember_me ? 1 : 0,
    row.mobile_scope_hash ?? null,
    now,
    row.expires_at
  );
}

export function consumeOAuthPendingState(state: string): OAuthPendingRow | null {
  const db = getAuthDb();
  const row = db
    .prepare('SELECT * FROM oauth_pending_states WHERE state = ?')
    .get(state) as OAuthPendingRow | undefined;
  db.prepare('DELETE FROM oauth_pending_states WHERE state = ?').run(state);
  if (!row) return null;
  if (Date.now() > row.expires_at) return null;
  return row;
}

export function listGmailAccountsForUser(userId: string): GmailAccountRow[] {
  const db = getAuthDb();
  return db
    .prepare('SELECT * FROM gmail_accounts WHERE user_id = ? ORDER BY connected_at ASC')
    .all(userId) as unknown as GmailAccountRow[];
}

export function getGmailAccountForUser(
  userId: string,
  accountId: string
): GmailAccountRow | null {
  const db = getAuthDb();
  const row = db
    .prepare('SELECT * FROM gmail_accounts WHERE id = ? AND user_id = ?')
    .get(accountId, userId) as GmailAccountRow | undefined;
  return row ?? null;
}

export function upsertGmailAccountTokens(params: {
  userId: string;
  googleSub: string;
  email: string;
  displayName?: string | null;
  scopes: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresInSeconds: number;
  expectedAccountId?: string | null;
}): GmailAccountRow {
  const db = getAuthDb();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const normalizedEmail = params.email.trim().toLowerCase();

  let existing: GmailAccountRow | undefined;
  if (params.expectedAccountId) {
    existing = db
      .prepare('SELECT * FROM gmail_accounts WHERE id = ? AND user_id = ?')
      .get(params.expectedAccountId, params.userId) as GmailAccountRow | undefined;
  }
  if (!existing) {
    existing = db
      .prepare('SELECT * FROM gmail_accounts WHERE user_id = ? AND lower(email) = ?')
      .get(params.userId, normalizedEmail) as GmailAccountRow | undefined;
  }

  const accessEnc = encryptSecret(params.accessToken);
  const refreshEnc = params.refreshToken ? encryptSecret(params.refreshToken) : null;
  const expiresAt = now + Math.max(60, params.expiresInSeconds) * 1000;

  if (existing) {
    const finalRefreshEnc = refreshEnc ?? existing.refresh_token_enc;
    const hasRefresh = finalRefreshEnc ? 1 : 0;
    db.prepare(
      `UPDATE gmail_accounts
       SET google_sub = ?, email = ?, display_name = COALESCE(?, display_name),
           scopes = ?, permission_status = 'granted', status = 'connected',
           access_token_enc = ?, refresh_token_enc = ?, token_expires_at = ?,
           has_refresh_token = ?, last_error = NULL, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      params.googleSub,
      params.email.trim(),
      params.displayName ?? null,
      params.scopes,
      accessEnc,
      finalRefreshEnc,
      expiresAt,
      hasRefresh,
      now,
      existing.id,
      params.userId
    );
    return db
      .prepare('SELECT * FROM gmail_accounts WHERE id = ? AND user_id = ?')
      .get(existing.id, params.userId) as unknown as GmailAccountRow;
  }

  const accountId = `gm_${createHash('sha256')
    .update(`${params.userId}:${params.googleSub}:${normalizedEmail}`)
    .digest('hex')
    .slice(0, 20)}`;

  db.prepare(
    `INSERT INTO gmail_accounts (
      id, user_id, google_sub, email, display_name, scopes,
      permission_status, status, access_token_enc, refresh_token_enc,
      token_expires_at, has_refresh_token, email_count, newsletter_count,
      last_synced_at, last_synced_label, connected_at, last_error, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'granted', 'connected', ?, ?, ?, ?, 0, 0, NULL, NULL, ?, NULL, ?)`
  ).run(
    accountId,
    params.userId,
    params.googleSub,
    params.email.trim(),
    params.displayName ?? null,
    params.scopes,
    accessEnc,
    refreshEnc,
    expiresAt,
    refreshEnc ? 1 : 0,
    nowIso,
    now
  );

  return db
    .prepare('SELECT * FROM gmail_accounts WHERE id = ? AND user_id = ?')
    .get(accountId, params.userId) as unknown as GmailAccountRow;
}

export function updateGmailAccountRefreshedTokens(params: {
  userId: string;
  accountId: string;
  accessToken: string;
  expiresInSeconds: number;
  rotatedRefreshToken?: string | null;
  scopes?: string | null;
}): void {
  const db = getAuthDb();
  const now = Date.now();
  const accessEnc = encryptSecret(params.accessToken);
  const expiresAt = now + Math.max(60, params.expiresInSeconds) * 1000;

  if (params.rotatedRefreshToken) {
    const refreshEnc = encryptSecret(params.rotatedRefreshToken);
    db.prepare(
      `UPDATE gmail_accounts
       SET access_token_enc = ?, refresh_token_enc = ?, token_expires_at = ?,
           has_refresh_token = 1, permission_status = 'granted', status = 'connected',
           scopes = COALESCE(?, scopes), last_error = NULL, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      accessEnc,
      refreshEnc,
      expiresAt,
      params.scopes ?? null,
      now,
      params.accountId,
      params.userId
    );
    return;
  }

  db.prepare(
    `UPDATE gmail_accounts
     SET access_token_enc = ?, token_expires_at = ?, permission_status = 'granted',
         status = 'connected', scopes = COALESCE(?, scopes), last_error = NULL, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(accessEnc, expiresAt, params.scopes ?? null, now, params.accountId, params.userId);
}

export function updateGmailAccountStatus(params: {
  userId: string;
  accountId: string;
  status: 'connected' | 'session_expired' | 'revoked' | 'error';
  permissionStatus?: 'granted' | 'revoked' | 'expired';
  clearTokens?: boolean;
  lastError?: string | null;
}): void {
  const db = getAuthDb();
  const now = Date.now();
  if (params.clearTokens) {
    db.prepare(
      `UPDATE gmail_accounts
       SET status = ?, permission_status = COALESCE(?, permission_status),
           access_token_enc = NULL, refresh_token_enc = NULL, token_expires_at = NULL,
           has_refresh_token = 0, last_error = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      params.status,
      params.permissionStatus ?? null,
      params.lastError ?? null,
      now,
      params.accountId,
      params.userId
    );
    return;
  }

  db.prepare(
    `UPDATE gmail_accounts
     SET status = ?, permission_status = COALESCE(?, permission_status),
         last_error = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    params.status,
    params.permissionStatus ?? null,
    params.lastError ?? null,
    now,
    params.accountId,
    params.userId
  );
}

export function updateGmailAccountSyncStats(params: {
  userId: string;
  accountId: string;
  emailCount?: number;
  newsletterCount?: number;
}): GmailAccountRow | null {
  const db = getAuthDb();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const label = `Today · ${new Date(now).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  db.prepare(
    `UPDATE gmail_accounts
     SET status = 'connected', permission_status = 'granted', last_error = NULL,
         email_count = COALESCE(?, email_count),
         newsletter_count = COALESCE(?, newsletter_count),
         last_synced_at = ?, last_synced_label = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    params.emailCount ?? null,
    params.newsletterCount ?? null,
    nowIso,
    label,
    now,
    params.accountId,
    params.userId
  );

  return getGmailAccountForUser(params.userId, params.accountId);
}

export function deleteGmailAccountForUser(userId: string, accountId: string): boolean {
  const db = getAuthDb();
  const result = db
    .prepare('DELETE FROM gmail_accounts WHERE id = ? AND user_id = ?')
    .run(accountId, userId);
  return result.changes > 0;
}

export function getMobileVerificationByScope(ownerScope: string): MobileVerificationRow | null {
  const db = getAuthDb();
  const row = db
    .prepare('SELECT * FROM mobile_verifications WHERE owner_scope = ?')
    .get(ownerScope) as MobileVerificationRow | undefined;
  return row ?? null;
}

export function saveVerifiedMobile(params: {
  ownerScope: string;
  userId?: string | null;
  countryCode: string;
  nationalNumber: string;
  e164Phone: string;
  maskedPhone: string;
}): MobileVerificationRow {
  const db = getAuthDb();
  const now = Date.now();
  const verifiedAt = new Date(now).toISOString();

  db.prepare(
    `INSERT INTO mobile_verifications (
      owner_scope, user_id, country_code, national_number,
      e164_phone, masked_phone, verified, verified_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(owner_scope) DO UPDATE SET
      user_id = COALESCE(excluded.user_id, mobile_verifications.user_id),
      country_code = excluded.country_code,
      national_number = excluded.national_number,
      e164_phone = excluded.e164_phone,
      masked_phone = excluded.masked_phone,
      verified = 1,
      verified_at = excluded.verified_at,
      updated_at = excluded.updated_at`
  ).run(
    params.ownerScope,
    params.userId ?? null,
    params.countryCode,
    params.nationalNumber,
    params.e164Phone,
    params.maskedPhone,
    verifiedAt,
    now
  );

  return getMobileVerificationByScope(params.ownerScope)!;
}

export function migrateMobileVerificationScope(fromScope: string, toUserScope: string, userId: string): void {
  const db = getAuthDb();
  const existingTarget = getMobileVerificationByScope(toUserScope);
  if (existingTarget && existingTarget.verified === 1) {
    return;
  }
  const source = getMobileVerificationByScope(fromScope);
  if (!source || source.verified !== 1) return;

  db.prepare(
    `INSERT INTO mobile_verifications (
      owner_scope, user_id, country_code, national_number,
      e164_phone, masked_phone, verified, verified_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(owner_scope) DO UPDATE SET
      user_id = excluded.user_id,
      country_code = excluded.country_code,
      national_number = excluded.national_number,
      e164_phone = excluded.e164_phone,
      masked_phone = excluded.masked_phone,
      verified = 1,
      verified_at = excluded.verified_at,
      updated_at = excluded.updated_at`
  ).run(
    toUserScope,
    userId,
    source.country_code,
    source.national_number,
    source.e164_phone,
    source.masked_phone,
    source.verified_at,
    Date.now()
  );
  db.prepare('DELETE FROM mobile_verifications WHERE owner_scope = ?').run(fromScope);
}

export function deleteMobileVerificationByScope(ownerScope: string): boolean {
  const db = getAuthDb();
  const result = db
    .prepare('DELETE FROM mobile_verifications WHERE owner_scope = ?')
    .run(ownerScope);
  return result.changes > 0;
}

export function getLatestActiveOtpChallenge(
  ownerScope: string,
  e164Phone: string
): OtpChallengeRow | null {
  const db = getAuthDb();
  const row = db
    .prepare(
      `SELECT * FROM otp_challenges
       WHERE owner_scope = ? AND e164_phone = ? AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(ownerScope, e164Phone) as OtpChallengeRow | undefined;
  return row ?? null;
}

export function createOtpChallenge(params: {
  ownerScope: string;
  e164Phone: string;
  countryCode: string;
  nationalNumber: string;
  otpHmac: string | null;
  salt: string;
  provider: 'twilio_verify' | 'twilio_sms' | 'msg91';
  maxAttempts: number;
  expiresAt: number;
  resendAvailableAt: number;
}): OtpChallengeRow {
  const db = getAuthDb();
  const now = Date.now();
  // Invalidate any prior unconsumed challenges for same owner+phone
  db.prepare(
    `UPDATE otp_challenges SET consumed_at = ?
     WHERE owner_scope = ? AND e164_phone = ? AND consumed_at IS NULL`
  ).run(now, params.ownerScope, params.e164Phone);

  const id = `otp_${randomBytes(12).toString('hex')}`;
  db.prepare(
    `INSERT INTO otp_challenges (
      id, owner_scope, e164_phone, country_code, national_number,
      otp_hmac, salt, provider, attempts, max_attempts,
      expires_at, resend_available_at, consumed_at, locked_until, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, NULL, ?)`
  ).run(
    id,
    params.ownerScope,
    params.e164Phone,
    params.countryCode,
    params.nationalNumber,
    params.otpHmac,
    params.salt,
    params.provider,
    params.maxAttempts,
    params.expiresAt,
    params.resendAvailableAt,
    now
  );

  return db.prepare('SELECT * FROM otp_challenges WHERE id = ?').get(id) as unknown as OtpChallengeRow;
}

export function incrementOtpAttempts(
  challengeId: string,
  lockUntilMs?: number | null
): number {
  const db = getAuthDb();
  db.prepare(
    `UPDATE otp_challenges
     SET attempts = attempts + 1,
         locked_until = COALESCE(?, locked_until)
     WHERE id = ?`
  ).run(lockUntilMs ?? null, challengeId);
  const row = db
    .prepare('SELECT attempts FROM otp_challenges WHERE id = ?')
    .get(challengeId) as { attempts: number } | undefined;
  return row?.attempts ?? 0;
}

export function markOtpChallengeConsumed(challengeId: string): void {
  const db = getAuthDb();
  db.prepare('UPDATE otp_challenges SET consumed_at = ? WHERE id = ?').run(
    Date.now(),
    challengeId
  );
}
