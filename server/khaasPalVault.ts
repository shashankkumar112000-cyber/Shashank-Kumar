import { randomBytes } from 'crypto';
import { getAuthDb } from './authVault.ts';
import type {
  KhaasPalCategoryId,
  KhaasPalExperienceType,
  KhaasPalInteractionStyle,
  KhaasPalInvitation,
  KhaasPalRsvpStatus,
  KhaasPalThemeColorId,
} from '../src/types/vaani.ts';

let khaasPalSchemaInitialized = false;

const VALID_EXPERIENCE_TYPES = new Set<KhaasPalExperienceType>([
  'invitation',
  'greeting',
  'celebration',
  'surprise_message',
  'memory',
  'event_page',
]);

const VALID_CATEGORIES = new Set<KhaasPalCategoryId>([
  'birthday',
  'wedding',
  'engagement',
  'anniversary',
  'housewarming',
  'party',
  'graduation',
  'festival',
  'custom',
]);

const VALID_INTERACTIONS = new Set<KhaasPalInteractionStyle>([
  'open_envelope',
  'reveal_surprise',
  'event_countdown',
  'elegant_card',
  'photo_memory',
]);

const VALID_THEMES = new Set<KhaasPalThemeColorId>([
  'lavender_peach',
  'royal_gold',
  'rose_blush',
  'saffron_warm',
  'emerald_festive',
  'midnight_plum',
]);

const VALID_RSVP = new Set<KhaasPalRsvpStatus>(['pending', 'accepted', 'maybe', 'declined']);

export function ensureKhaasPalSchema(): void {
  if (khaasPalSchemaInitialized) return;
  const db = getAuthDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS khaas_pal_experiences (
      owner_scope TEXT NOT NULL,
      id TEXT NOT NULL,
      share_code TEXT NOT NULL UNIQUE,
      experience_type TEXT NOT NULL,
      box_type TEXT NOT NULL,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      template_id TEXT NOT NULL,
      template_name TEXT NOT NULL,
      interaction_style TEXT NOT NULL,
      theme_color TEXT NOT NULL,
      host_name TEXT NOT NULL,
      guest_name TEXT,
      event_title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT,
      venue TEXT NOT NULL,
      personal_message TEXT NOT NULL,
      additional_info TEXT,
      photo_data_url TEXT,
      photo_caption TEXT,
      recipient_contact TEXT,
      sent_channel TEXT,
      rsvp_status TEXT NOT NULL DEFAULT 'pending',
      rsvp_responded_at TEXT,
      opened_at TEXT,
      received_date_label TEXT NOT NULL,
      is_pinned_home INTEGER NOT NULL DEFAULT 0,
      is_home_dismissed INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_scope, id)
    );
    CREATE INDEX IF NOT EXISTS idx_khaas_pal_scope ON khaas_pal_experiences(owner_scope);
    CREATE INDEX IF NOT EXISTS idx_khaas_pal_share ON khaas_pal_experiences(share_code);
  `);
  khaasPalSchemaInitialized = true;
}

interface KhaasPalDbRow {
  owner_scope: string;
  id: string;
  share_code: string;
  experience_type: string;
  box_type: string;
  category: string;
  category_label: string;
  template_id: string;
  template_name: string;
  interaction_style: string;
  theme_color: string;
  host_name: string;
  guest_name: string | null;
  event_title: string;
  event_date: string;
  event_time: string | null;
  venue: string;
  personal_message: string;
  additional_info: string | null;
  photo_data_url: string | null;
  photo_caption: string | null;
  recipient_contact: string | null;
  sent_channel: string | null;
  rsvp_status: string;
  rsvp_responded_at: string | null;
  opened_at: string | null;
  received_date_label: string;
  is_pinned_home: number;
  is_home_dismissed: number;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

function sanitizeSafePhoto(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (
    trimmed.length <= 220_000 &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

function mapRow(row: KhaasPalDbRow): KhaasPalInvitation {
  return {
    id: row.id,
    shareCode: row.share_code,
    experienceType: VALID_EXPERIENCE_TYPES.has(row.experience_type as KhaasPalExperienceType)
      ? (row.experience_type as KhaasPalExperienceType)
      : 'invitation',
    boxType:
      row.box_type === 'received' || row.box_type === 'draft' ? row.box_type : 'sent',
    category: VALID_CATEGORIES.has(row.category as KhaasPalCategoryId)
      ? (row.category as KhaasPalCategoryId)
      : 'custom',
    categoryLabel: row.category_label,
    templateId: row.template_id,
    templateName: row.template_name,
    interactionStyle: VALID_INTERACTIONS.has(row.interaction_style as KhaasPalInteractionStyle)
      ? (row.interaction_style as KhaasPalInteractionStyle)
      : 'open_envelope',
    themeColor: VALID_THEMES.has(row.theme_color as KhaasPalThemeColorId)
      ? (row.theme_color as KhaasPalThemeColorId)
      : 'lavender_peach',
    hostName: row.host_name,
    guestName: row.guest_name ?? undefined,
    eventTitle: row.event_title,
    eventDate: row.event_date,
    eventTime: row.event_time ?? undefined,
    venue: row.venue,
    personalMessage: row.personal_message,
    additionalInfo: row.additional_info ?? undefined,
    photoDataUrl: sanitizeSafePhoto(row.photo_data_url) ?? undefined,
    photoCaption: row.photo_caption ?? undefined,
    recipientContact: row.recipient_contact ?? undefined,
    sentChannel:
      row.sent_channel === 'vaanisetu' ||
      row.sent_channel === 'link' ||
      row.sent_channel === 'whatsapp' ||
      row.sent_channel === 'email'
        ? row.sent_channel
        : undefined,
    rsvpStatus: VALID_RSVP.has(row.rsvp_status as KhaasPalRsvpStatus)
      ? (row.rsvp_status as KhaasPalRsvpStatus)
      : 'pending',
    rsvpRespondedAt: row.rsvp_responded_at ?? undefined,
    openedAt: row.opened_at ?? undefined,
    receivedDateLabel: row.received_date_label,
    isPinnedHomeNotification: Boolean(row.is_pinned_home),
    isHomeNotificationDismissed: Boolean(row.is_home_dismissed),
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeId(raw: unknown, prefix = 'kp'): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
    if (clean.length >= 3) return clean;
  }
  return `${prefix}_${randomBytes(6).toString('hex')}`;
}

function sanitizeShareCode(raw: unknown): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (clean.length >= 6) return clean;
  }
  return `kp_${randomBytes(6).toString('base64url')}`;
}

export function listKhaasPalForScope(ownerScope: string): KhaasPalInvitation[] {
  ensureKhaasPalSchema();
  const db = getAuthDb();
  const rows = db
    .prepare(
      'SELECT * FROM khaas_pal_experiences WHERE owner_scope = ? ORDER BY updated_at DESC LIMIT 200'
    )
    .all(ownerScope) as unknown as KhaasPalDbRow[];
  return rows.map(mapRow);
}

export function upsertKhaasPalForScope(
  ownerScope: string,
  item: Partial<KhaasPalInvitation>
): KhaasPalInvitation {
  ensureKhaasPalSchema();
  const db = getAuthDb();
  const nowIso = new Date().toISOString();
  const id = sanitizeId(item.id, 'kp');
  const existing = db
    .prepare('SELECT share_code FROM khaas_pal_experiences WHERE owner_scope = ? AND id = ?')
    .get(ownerScope, id) as { share_code?: string } | undefined;

  let shareCode = existing?.share_code || sanitizeShareCode(item.shareCode);
  if (!existing?.share_code) {
    const collision = db
      .prepare('SELECT id FROM khaas_pal_experiences WHERE share_code = ? AND id != ?')
      .get(shareCode, id);
    if (collision) {
      shareCode = `kp_${randomBytes(8).toString('base64url')}`;
    }
  }

  const normalized: KhaasPalInvitation = {
    id,
    shareCode,
    experienceType: VALID_EXPERIENCE_TYPES.has(item.experienceType as KhaasPalExperienceType)
      ? (item.experienceType as KhaasPalExperienceType)
      : 'invitation',
    boxType:
      item.boxType === 'received' || item.boxType === 'draft' ? item.boxType : 'sent',
    category: VALID_CATEGORIES.has(item.category as KhaasPalCategoryId)
      ? (item.category as KhaasPalCategoryId)
      : 'custom',
    categoryLabel: String(item.categoryLabel || 'Special Invitation').trim().slice(0, 64),
    templateId: String(item.templateId || 'custom-heartfelt-envelope').trim().slice(0, 64),
    templateName: String(item.templateName || 'Heartfelt Keepsake Envelope').trim().slice(0, 80),
    interactionStyle: VALID_INTERACTIONS.has(item.interactionStyle as KhaasPalInteractionStyle)
      ? (item.interactionStyle as KhaasPalInteractionStyle)
      : 'open_envelope',
    themeColor: VALID_THEMES.has(item.themeColor as KhaasPalThemeColorId)
      ? (item.themeColor as KhaasPalThemeColorId)
      : 'lavender_peach',
    hostName: String(item.hostName || 'VaaniSetu User').trim().slice(0, 100),
    guestName: item.guestName ? String(item.guestName).trim().slice(0, 100) : undefined,
    eventTitle: String(item.eventTitle || 'Special Celebration').trim().slice(0, 140),
    eventDate: String(item.eventDate || '').trim().slice(0, 32),
    eventTime: item.eventTime ? String(item.eventTime).trim().slice(0, 32) : undefined,
    venue: String(item.venue || 'To be announced').trim().slice(0, 180),
    personalMessage: String(item.personalMessage || '').trim().slice(0, 1500),
    additionalInfo: item.additionalInfo
      ? String(item.additionalInfo).trim().slice(0, 400)
      : undefined,
    photoDataUrl: sanitizeSafePhoto(item.photoDataUrl) ?? undefined,
    photoCaption: item.photoCaption
      ? String(item.photoCaption).trim().slice(0, 140)
      : undefined,
    recipientContact: item.recipientContact
      ? String(item.recipientContact).trim().slice(0, 140)
      : undefined,
    sentChannel:
      item.sentChannel === 'vaanisetu' ||
      item.sentChannel === 'link' ||
      item.sentChannel === 'whatsapp' ||
      item.sentChannel === 'email'
        ? item.sentChannel
        : undefined,
    rsvpStatus: VALID_RSVP.has(item.rsvpStatus as KhaasPalRsvpStatus)
      ? (item.rsvpStatus as KhaasPalRsvpStatus)
      : 'pending',
    rsvpRespondedAt: item.rsvpRespondedAt
      ? String(item.rsvpRespondedAt).trim().slice(0, 64)
      : undefined,
    openedAt: item.openedAt ? String(item.openedAt).trim().slice(0, 64) : undefined,
    receivedDateLabel: String(item.receivedDateLabel || 'Just now').trim().slice(0, 64),
    isPinnedHomeNotification: Boolean(item.isPinnedHomeNotification),
    isHomeNotificationDismissed: Boolean(item.isHomeNotificationDismissed),
    isDemo: Boolean(item.isDemo),
    createdAt: item.createdAt ? String(item.createdAt).slice(0, 64) : nowIso,
    updatedAt: nowIso,
  };

  db.prepare(`
    INSERT INTO khaas_pal_experiences (
      owner_scope, id, share_code, experience_type, box_type, category, category_label,
      template_id, template_name, interaction_style, theme_color, host_name, guest_name,
      event_title, event_date, event_time, venue, personal_message, additional_info,
      photo_data_url, photo_caption, recipient_contact, sent_channel, rsvp_status,
      rsvp_responded_at, opened_at, received_date_label, is_pinned_home, is_home_dismissed,
      is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_scope, id) DO UPDATE SET
      experience_type = excluded.experience_type,
      box_type = excluded.box_type,
      category = excluded.category,
      category_label = excluded.category_label,
      template_id = excluded.template_id,
      template_name = excluded.template_name,
      interaction_style = excluded.interaction_style,
      theme_color = excluded.theme_color,
      host_name = excluded.host_name,
      guest_name = excluded.guest_name,
      event_title = excluded.event_title,
      event_date = excluded.event_date,
      event_time = excluded.event_time,
      venue = excluded.venue,
      personal_message = excluded.personal_message,
      additional_info = excluded.additional_info,
      photo_data_url = COALESCE(excluded.photo_data_url, khaas_pal_experiences.photo_data_url),
      photo_caption = excluded.photo_caption,
      recipient_contact = excluded.recipient_contact,
      sent_channel = excluded.sent_channel,
      rsvp_status = excluded.rsvp_status,
      rsvp_responded_at = excluded.rsvp_responded_at,
      opened_at = excluded.opened_at,
      received_date_label = excluded.received_date_label,
      is_pinned_home = excluded.is_pinned_home,
      is_home_dismissed = excluded.is_home_dismissed,
      updated_at = excluded.updated_at
  `).run(
    ownerScope,
    normalized.id,
    normalized.shareCode,
    normalized.experienceType,
    normalized.boxType,
    normalized.category,
    normalized.categoryLabel,
    normalized.templateId,
    normalized.templateName,
    normalized.interactionStyle,
    normalized.themeColor,
    normalized.hostName,
    normalized.guestName ?? null,
    normalized.eventTitle,
    normalized.eventDate,
    normalized.eventTime ?? null,
    normalized.venue,
    normalized.personalMessage,
    normalized.additionalInfo ?? null,
    normalized.photoDataUrl ?? null,
    normalized.photoCaption ?? null,
    normalized.recipientContact ?? null,
    normalized.sentChannel ?? null,
    normalized.rsvpStatus,
    normalized.rsvpRespondedAt ?? null,
    normalized.openedAt ?? null,
    normalized.receivedDateLabel,
    normalized.isPinnedHomeNotification ? 1 : 0,
    normalized.isHomeNotificationDismissed ? 1 : 0,
    normalized.isDemo ? 1 : 0,
    normalized.createdAt,
    normalized.updatedAt
  );

  return normalized;
}

export function getSharedKhaasPalByCode(shareCode: string): KhaasPalInvitation | null {
  ensureKhaasPalSchema();
  const cleanCode = String(shareCode || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(cleanCode)) {
    return null;
  }
  const db = getAuthDb();
  const row = db
    .prepare('SELECT * FROM khaas_pal_experiences WHERE share_code = ? LIMIT 1')
    .get(cleanCode) as unknown as KhaasPalDbRow | undefined;
  return row ? mapRow(row) : null;
}

export function respondSharedKhaasPalRsvp(
  shareCode: string,
  status: KhaasPalRsvpStatus
): KhaasPalInvitation | null {
  ensureKhaasPalSchema();
  if (!VALID_RSVP.has(status)) return null;
  const cleanCode = String(shareCode || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(cleanCode)) return null;

  const db = getAuthDb();
  const nowIso = new Date().toISOString();
  const info = db
    .prepare(
      'UPDATE khaas_pal_experiences SET rsvp_status = ?, rsvp_responded_at = ?, updated_at = ? WHERE share_code = ?'
    )
    .run(status, nowIso, nowIso, cleanCode);

  if (info.changes === 0) return null;
  return getSharedKhaasPalByCode(cleanCode);
}

export function deleteKhaasPalForScope(ownerScope: string, id: string): boolean {
  ensureKhaasPalSchema();
  const db = getAuthDb();
  const info = db
    .prepare('DELETE FROM khaas_pal_experiences WHERE owner_scope = ? AND id = ?')
    .run(ownerScope, String(id).trim());
  return info.changes > 0;
}
