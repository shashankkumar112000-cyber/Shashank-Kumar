import { getAuthDb } from './authVault.ts';
import type {
  AutoPayMandate,
  AutoPayMandateStatus,
  AutoPayNotificationSettings,
  AutoPayPaymentStatus,
  AutoPayReminderPreset,
  FinanceSourceChannel,
  MobileRechargeRecord,
  PaymentOfferPlatform,
  PaymentOfferRecord,
  PaymentOfferStatus,
  PaymentOfferType,
} from '../src/types/vaani.ts';

let schemaInitialized = false;

export function ensureFinanceSchema(): void {
  if (schemaInitialized) return;
  const db = getAuthDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS finance_autopay_mandates (
      owner_scope TEXT NOT NULL,
      id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      amount REAL,
      mandate_limit REAL,
      activation_date TEXT,
      next_payment_date TEXT,
      last_payment_date TEXT,
      payment_frequency TEXT,
      payment_status TEXT NOT NULL,
      mandate_status TEXT NOT NULL,
      payment_method TEXT,
      source_message_id TEXT,
      source_fingerprint TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_scope, id)
    );
    CREATE INDEX IF NOT EXISTS idx_finance_autopay_scope ON finance_autopay_mandates(owner_scope);

    CREATE TABLE IF NOT EXISTS finance_mobile_recharges (
      owner_scope TEXT NOT NULL,
      id TEXT NOT NULL,
      operator TEXT NOT NULL,
      amount REAL,
      recharge_date TEXT,
      validity_days INTEGER,
      expiry_date TEXT,
      data_allowance TEXT,
      calling_benefits TEXT,
      plan_details TEXT,
      mobile_number_masked TEXT,
      source_message_id TEXT,
      source_fingerprint TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_scope, id),
      UNIQUE (owner_scope, source_fingerprint)
    );
    CREATE INDEX IF NOT EXISTS idx_finance_recharge_scope ON finance_mobile_recharges(owner_scope);

    CREATE TABLE IF NOT EXISTS finance_autopay_settings (
      owner_scope TEXT PRIMARY KEY,
      preset TEXT NOT NULL,
      days_before INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS finance_dismissed_reminders (
      owner_scope TEXT NOT NULL,
      dismiss_key TEXT NOT NULL,
      reminder_type TEXT NOT NULL,
      related_record_id TEXT NOT NULL,
      target_date TEXT NOT NULL,
      dismissed_at TEXT NOT NULL,
      PRIMARY KEY (owner_scope, dismiss_key)
    );
    CREATE INDEX IF NOT EXISTS idx_finance_dismissed_scope ON finance_dismissed_reminders(owner_scope);

    CREATE TABLE IF NOT EXISTS finance_payment_offers (
      owner_scope TEXT NOT NULL,
      id TEXT NOT NULL,
      payment_platform TEXT NOT NULL,
      merchant_name TEXT,
      offer_type TEXT NOT NULL,
      offer_type_label TEXT NOT NULL,
      applicable_activity TEXT NOT NULL,
      cashback_amount REAL,
      discount_amount REAL,
      reward_label TEXT,
      minimum_transaction_amount REAL,
      maximum_cashback_limit REAL,
      offer_description TEXT NOT NULL,
      expiry_date TEXT,
      terms_and_conditions TEXT,
      offer_link TEXT,
      offer_status TEXT NOT NULL,
      source_message_id TEXT,
      source_fingerprint TEXT NOT NULL,
      source_platform TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_scope, id),
      UNIQUE (owner_scope, source_fingerprint)
    );
    CREATE INDEX IF NOT EXISTS idx_finance_offer_scope ON finance_payment_offers(owner_scope);
  `);
  schemaInitialized = true;
}

interface AutoPayDbRow {
  owner_scope: string;
  id: string;
  service_name: string;
  amount: number | null;
  mandate_limit: number | null;
  activation_date: string | null;
  next_payment_date: string | null;
  last_payment_date: string | null;
  payment_frequency: string | null;
  payment_status: string;
  mandate_status: string;
  payment_method: string | null;
  source_message_id: string | null;
  source_fingerprint: string;
  source_channel: string;
  raw_text: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

interface RechargeDbRow {
  owner_scope: string;
  id: string;
  operator: string;
  amount: number | null;
  recharge_date: string | null;
  validity_days: number | null;
  expiry_date: string | null;
  data_allowance: string | null;
  calling_benefits: string | null;
  plan_details: string | null;
  mobile_number_masked: string | null;
  source_message_id: string | null;
  source_fingerprint: string;
  source_channel: string;
  raw_text: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

function mapAutoPayRow(row: AutoPayDbRow): AutoPayMandate {
  return {
    id: row.id,
    serviceName: row.service_name,
    amount: row.amount,
    mandateLimit: row.mandate_limit,
    activationDate: row.activation_date,
    nextPaymentDate: row.next_payment_date,
    lastPaymentDate: row.last_payment_date,
    paymentFrequency: row.payment_frequency,
    paymentStatus: row.payment_status as AutoPayPaymentStatus,
    mandateStatus: row.mandate_status as AutoPayMandateStatus,
    paymentMethod: row.payment_method,
    sourceMessageId: row.source_message_id ?? undefined,
    sourceFingerprint: row.source_fingerprint,
    sourceChannel: row.source_channel as FinanceSourceChannel,
    rawText: row.raw_text,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRechargeRow(row: RechargeDbRow): MobileRechargeRecord {
  return {
    id: row.id,
    operator: row.operator,
    amount: row.amount,
    rechargeDate: row.recharge_date,
    validityDays: row.validity_days,
    expiryDate: row.expiry_date,
    dataAllowance: row.data_allowance,
    callingBenefits: row.calling_benefits,
    planDetails: row.plan_details,
    mobileNumberMasked: row.mobile_number_masked,
    sourceMessageId: row.source_message_id ?? undefined,
    sourceFingerprint: row.source_fingerprint,
    sourceChannel: row.source_channel as FinanceSourceChannel,
    rawText: row.raw_text,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface OfferDbRow {
  owner_scope: string;
  id: string;
  payment_platform: string;
  merchant_name: string | null;
  offer_type: string;
  offer_type_label: string;
  applicable_activity: string;
  cashback_amount: number | null;
  discount_amount: number | null;
  reward_label: string | null;
  minimum_transaction_amount: number | null;
  maximum_cashback_limit: number | null;
  offer_description: string;
  expiry_date: string | null;
  terms_and_conditions: string | null;
  offer_link: string | null;
  offer_status: string;
  source_message_id: string | null;
  source_fingerprint: string;
  source_platform: string;
  raw_text: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

function sanitizeOfferUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return null;
  } catch {
    return null;
  }
}

function mapPaymentOfferRow(row: OfferDbRow): PaymentOfferRecord {
  return {
    id: row.id,
    paymentPlatform: row.payment_platform as PaymentOfferPlatform,
    merchantName: row.merchant_name,
    offerType: row.offer_type as PaymentOfferType,
    offerTypeLabel: row.offer_type_label,
    applicableActivity: row.applicable_activity,
    cashbackAmount: row.cashback_amount,
    discountAmount: row.discount_amount,
    rewardLabel: row.reward_label,
    minimumTransactionAmount: row.minimum_transaction_amount,
    maximumCashbackLimit: row.maximum_cashback_limit,
    offerDescription: row.offer_description,
    expiryDate: row.expiry_date,
    termsAndConditions: row.terms_and_conditions,
    offerLink: sanitizeOfferUrl(row.offer_link),
    offerStatus: row.offer_status as PaymentOfferStatus,
    sourceMessageId: row.source_message_id ?? undefined,
    sourceFingerprint: row.source_fingerprint,
    sourcePlatform: row.source_platform as FinanceSourceChannel,
    rawText: row.raw_text,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getFinanceStateForScope(ownerScope: string): {
  autoPayMandates: AutoPayMandate[];
  mobileRecharges: MobileRechargeRecord[];
  paymentOffers: PaymentOfferRecord[];
  autoPaySettings: AutoPayNotificationSettings;
  dismissedReminderKeys: string[];
} {
  ensureFinanceSchema();
  const db = getAuthDb();

  const mandateRows = db
    .prepare('SELECT * FROM finance_autopay_mandates WHERE owner_scope = ? ORDER BY updated_at DESC')
    .all(ownerScope) as unknown as AutoPayDbRow[];

  const rechargeRows = db
    .prepare('SELECT * FROM finance_mobile_recharges WHERE owner_scope = ? ORDER BY recharge_date DESC, updated_at DESC')
    .all(ownerScope) as unknown as RechargeDbRow[];

  const offerRows = db
    .prepare('SELECT * FROM finance_payment_offers WHERE owner_scope = ? ORDER BY updated_at DESC')
    .all(ownerScope) as unknown as OfferDbRow[];

  const settingsRow = db
    .prepare('SELECT preset, days_before FROM finance_autopay_settings WHERE owner_scope = ?')
    .get(ownerScope) as { preset?: string; days_before?: number } | undefined;

  const dismissedRows = db
    .prepare('SELECT dismiss_key FROM finance_dismissed_reminders WHERE owner_scope = ? ORDER BY dismissed_at DESC LIMIT 200')
    .all(ownerScope) as Array<{ dismiss_key: string }>;

  const rawDays = Number(settingsRow?.days_before);
  const daysBefore = Number.isFinite(rawDays)
    ? Math.max(1, Math.min(60, Math.round(rawDays)))
    : 2;
  const presetCandidate = settingsRow?.preset;
  const preset: AutoPayReminderPreset =
    presetCandidate === '2' ||
    presetCandidate === '3' ||
    presetCandidate === '5' ||
    presetCandidate === '7' ||
    presetCandidate === 'custom'
      ? presetCandidate
      : '2';

  return {
    autoPayMandates: mandateRows.map(mapAutoPayRow),
    mobileRecharges: rechargeRows.map(mapRechargeRow),
    paymentOffers: offerRows.map(mapPaymentOfferRow),
    autoPaySettings: { preset, daysBefore },
    dismissedReminderKeys: dismissedRows.map((r) => r.dismiss_key),
  };
}

export function upsertFinanceRecordsForScope(
  ownerScope: string,
  mandates: AutoPayMandate[],
  recharges: MobileRechargeRecord[],
  paymentOffers: PaymentOfferRecord[] = []
): void {
  ensureFinanceSchema();
  const db = getAuthDb();

  const insertMandate = db.prepare(`
    INSERT INTO finance_autopay_mandates (
      owner_scope, id, service_name, amount, mandate_limit, activation_date,
      next_payment_date, last_payment_date, payment_frequency, payment_status,
      mandate_status, payment_method, source_message_id, source_fingerprint,
      source_channel, raw_text, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_scope, id) DO UPDATE SET
      service_name = excluded.service_name,
      amount = COALESCE(excluded.amount, finance_autopay_mandates.amount),
      mandate_limit = COALESCE(excluded.mandate_limit, finance_autopay_mandates.mandate_limit),
      activation_date = COALESCE(finance_autopay_mandates.activation_date, excluded.activation_date),
      next_payment_date = excluded.next_payment_date,
      last_payment_date = COALESCE(excluded.last_payment_date, finance_autopay_mandates.last_payment_date),
      payment_frequency = COALESCE(excluded.payment_frequency, finance_autopay_mandates.payment_frequency),
      payment_status = excluded.payment_status,
      mandate_status = excluded.mandate_status,
      payment_method = COALESCE(excluded.payment_method, finance_autopay_mandates.payment_method),
      source_message_id = COALESCE(excluded.source_message_id, finance_autopay_mandates.source_message_id),
      source_fingerprint = excluded.source_fingerprint,
      source_channel = excluded.source_channel,
      raw_text = excluded.raw_text,
      is_demo = excluded.is_demo,
      updated_at = excluded.updated_at
  `);

  for (const m of mandates.slice(0, 200)) {
    insertMandate.run(
      ownerScope,
      String(m.id).slice(0, 128),
      String(m.serviceName).slice(0, 120),
      m.amount ?? null,
      m.mandateLimit ?? null,
      m.activationDate ?? null,
      m.nextPaymentDate ?? null,
      m.lastPaymentDate ?? null,
      m.paymentFrequency ?? null,
      String(m.paymentStatus).slice(0, 24),
      String(m.mandateStatus).slice(0, 24),
      m.paymentMethod ?? null,
      m.sourceMessageId ?? null,
      String(m.sourceFingerprint).slice(0, 128),
      String(m.sourceChannel).slice(0, 32),
      String(m.rawText).slice(0, 1000),
      m.isDemo ? 1 : 0,
      String(m.createdAt || new Date().toISOString()),
      String(m.updatedAt || new Date().toISOString())
    );
  }

  const insertRecharge = db.prepare(`
    INSERT INTO finance_mobile_recharges (
      owner_scope, id, operator, amount, recharge_date, validity_days,
      expiry_date, data_allowance, calling_benefits, plan_details,
      mobile_number_masked, source_message_id, source_fingerprint,
      source_channel, raw_text, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_scope, source_fingerprint) DO UPDATE SET
      operator = excluded.operator,
      amount = COALESCE(excluded.amount, finance_mobile_recharges.amount),
      recharge_date = COALESCE(excluded.recharge_date, finance_mobile_recharges.recharge_date),
      validity_days = COALESCE(excluded.validity_days, finance_mobile_recharges.validity_days),
      expiry_date = COALESCE(excluded.expiry_date, finance_mobile_recharges.expiry_date),
      data_allowance = COALESCE(excluded.data_allowance, finance_mobile_recharges.data_allowance),
      calling_benefits = COALESCE(excluded.calling_benefits, finance_mobile_recharges.calling_benefits),
      plan_details = COALESCE(excluded.plan_details, finance_mobile_recharges.plan_details),
      mobile_number_masked = COALESCE(excluded.mobile_number_masked, finance_mobile_recharges.mobile_number_masked),
      source_message_id = COALESCE(excluded.source_message_id, finance_mobile_recharges.source_message_id),
      raw_text = excluded.raw_text,
      is_demo = excluded.is_demo,
      updated_at = excluded.updated_at
  `);

  for (const r of recharges.slice(0, 200)) {
    insertRecharge.run(
      ownerScope,
      String(r.id).slice(0, 128),
      String(r.operator).slice(0, 64),
      r.amount ?? null,
      r.rechargeDate ?? null,
      r.validityDays ?? null,
      r.expiryDate ?? null,
      r.dataAllowance ?? null,
      r.callingBenefits ?? null,
      r.planDetails ?? null,
      r.mobileNumberMasked ?? null,
      r.sourceMessageId ?? null,
      String(r.sourceFingerprint).slice(0, 128),
      String(r.sourceChannel).slice(0, 32),
      String(r.rawText).slice(0, 1000),
      r.isDemo ? 1 : 0,
      String(r.createdAt || new Date().toISOString()),
      String(r.updatedAt || new Date().toISOString())
    );
  }

  const insertOffer = db.prepare(`
    INSERT INTO finance_payment_offers (
      owner_scope, id, payment_platform, merchant_name, offer_type, offer_type_label,
      applicable_activity, cashback_amount, discount_amount, reward_label,
      minimum_transaction_amount, maximum_cashback_limit, offer_description,
      expiry_date, terms_and_conditions, offer_link, offer_status,
      source_message_id, source_fingerprint, source_platform, raw_text,
      is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_scope, source_fingerprint) DO UPDATE SET
      payment_platform = excluded.payment_platform,
      merchant_name = COALESCE(excluded.merchant_name, finance_payment_offers.merchant_name),
      offer_type = excluded.offer_type,
      offer_type_label = excluded.offer_type_label,
      applicable_activity = excluded.applicable_activity,
      cashback_amount = COALESCE(excluded.cashback_amount, finance_payment_offers.cashback_amount),
      discount_amount = COALESCE(excluded.discount_amount, finance_payment_offers.discount_amount),
      reward_label = COALESCE(excluded.reward_label, finance_payment_offers.reward_label),
      minimum_transaction_amount = COALESCE(excluded.minimum_transaction_amount, finance_payment_offers.minimum_transaction_amount),
      maximum_cashback_limit = COALESCE(excluded.maximum_cashback_limit, finance_payment_offers.maximum_cashback_limit),
      offer_description = excluded.offer_description,
      expiry_date = COALESCE(excluded.expiry_date, finance_payment_offers.expiry_date),
      terms_and_conditions = COALESCE(excluded.terms_and_conditions, finance_payment_offers.terms_and_conditions),
      offer_link = COALESCE(excluded.offer_link, finance_payment_offers.offer_link),
      offer_status = excluded.offer_status,
      source_message_id = COALESCE(excluded.source_message_id, finance_payment_offers.source_message_id),
      raw_text = excluded.raw_text,
      is_demo = excluded.is_demo,
      updated_at = excluded.updated_at
  `);

  for (const o of paymentOffers.slice(0, 200)) {
    insertOffer.run(
      ownerScope,
      String(o.id).slice(0, 128),
      String(o.paymentPlatform).slice(0, 32),
      o.merchantName ? String(o.merchantName).slice(0, 100) : null,
      String(o.offerType).slice(0, 24),
      String(o.offerTypeLabel).slice(0, 48),
      String(o.applicableActivity).slice(0, 64),
      o.cashbackAmount ?? null,
      o.discountAmount ?? null,
      o.rewardLabel ? String(o.rewardLabel).slice(0, 120) : null,
      o.minimumTransactionAmount ?? null,
      o.maximumCashbackLimit ?? null,
      String(o.offerDescription).slice(0, 400),
      o.expiryDate ?? null,
      o.termsAndConditions ? String(o.termsAndConditions).slice(0, 400) : null,
      sanitizeOfferUrl(o.offerLink),
      String(o.offerStatus).slice(0, 24),
      o.sourceMessageId ?? null,
      String(o.sourceFingerprint).slice(0, 128),
      String(o.sourcePlatform).slice(0, 32),
      String(o.rawText).slice(0, 1000),
      o.isDemo ? 1 : 0,
      String(o.createdAt || new Date().toISOString()),
      String(o.updatedAt || new Date().toISOString())
    );
  }
}

export function saveAutoPaySettingsForScope(
  ownerScope: string,
  settings: AutoPayNotificationSettings
): AutoPayNotificationSettings {
  ensureFinanceSchema();
  const db = getAuthDb();
  const daysBefore = Math.max(1, Math.min(60, Math.round(Number(settings.daysBefore) || 2)));
  const preset: AutoPayReminderPreset =
    settings.preset === '2' ||
    settings.preset === '3' ||
    settings.preset === '5' ||
    settings.preset === '7' ||
    settings.preset === 'custom'
      ? settings.preset
      : 'custom';
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO finance_autopay_settings (owner_scope, preset, days_before, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(owner_scope) DO UPDATE SET
      preset = excluded.preset,
      days_before = excluded.days_before,
      updated_at = excluded.updated_at
  `).run(ownerScope, preset, daysBefore, nowIso);

  return { preset, daysBefore };
}

export function dismissFinanceReminderForScope(params: {
  ownerScope: string;
  dismissKey: string;
  reminderType: 'autopay' | 'recharge';
  relatedRecordId: string;
  targetDate: string;
}): void {
  ensureFinanceSchema();
  const db = getAuthDb();
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO finance_dismissed_reminders (
      owner_scope, dismiss_key, reminder_type, related_record_id, target_date, dismissed_at
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(owner_scope, dismiss_key) DO UPDATE SET
      dismissed_at = excluded.dismissed_at
  `).run(
    params.ownerScope,
    String(params.dismissKey).slice(0, 180),
    params.reminderType === 'recharge' ? 'recharge' : 'autopay',
    String(params.relatedRecordId).slice(0, 128),
    String(params.targetDate).slice(0, 32),
    nowIso
  );
}

export function restoreFinanceReminderForScope(
  ownerScope: string,
  dismissKey: string
): void {
  ensureFinanceSchema();
  const db = getAuthDb();
  db.prepare(
    'DELETE FROM finance_dismissed_reminders WHERE owner_scope = ? AND dismiss_key = ?'
  ).run(ownerScope, String(dismissKey).slice(0, 180));
}

