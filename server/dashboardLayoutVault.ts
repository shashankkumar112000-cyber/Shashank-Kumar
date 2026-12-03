import { getAuthDb } from './authVault.ts';

let schemaInitialized = false;

export function ensureDashboardLayoutSchema(): void {
  if (schemaInitialized) return;
  const db = getAuthDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_dashboard_layouts (
      owner_scope TEXT PRIMARY KEY,
      card_order_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  schemaInitialized = true;
}

export function sanitizeDashboardOrderList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 80);
    if (!trimmed || seen.has(trimmed)) continue;
    if (!/^[a-zA-Z0-9_:-]+$/.test(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 60) break;
  }
  return out;
}

export function getDashboardOrderForScope(ownerScope: string): string[] {
  ensureDashboardLayoutSchema();
  const db = getAuthDb();
  const row = db
    .prepare('SELECT card_order_json FROM user_dashboard_layouts WHERE owner_scope = ?')
    .get(ownerScope) as { card_order_json?: string } | undefined;
  if (!row?.card_order_json) return [];
  try {
    return sanitizeDashboardOrderList(JSON.parse(row.card_order_json));
  } catch {
    return [];
  }
}

export function saveDashboardOrderForScope(ownerScope: string, order: unknown): string[] {
  ensureDashboardLayoutSchema();
  const db = getAuthDb();
  const sanitized = sanitizeDashboardOrderList(order);
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_dashboard_layouts (owner_scope, card_order_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(owner_scope) DO UPDATE SET
       card_order_json = excluded.card_order_json,
       updated_at = excluded.updated_at`
  ).run(ownerScope, JSON.stringify(sanitized), nowIso);
  return sanitized;
}
