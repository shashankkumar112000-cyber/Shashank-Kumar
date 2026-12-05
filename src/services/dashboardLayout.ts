import type { BuiltInHomeFeatureId, CustomTracker, HomeFeatureId } from '../types/vaani';

export const DEFAULT_DASHBOARD_FEATURE_ORDER: BuiltInHomeFeatureId[] = [
  'messages',
  'gmail',
  'updates',
  'ask_anything',
  'money_summary',
  'deadlines',
  'newsletter_reader',
  'offerbox',
  'saved_messages',
  'spam_messages',
  'message_watch',
  'family_connect',
  'custom_space',
  'my_activities',
];

const BUILT_IN_SET = new Set<string>(DEFAULT_DASHBOARD_FEATURE_ORDER);

export function isValidDashboardFeatureId(id: unknown): id is HomeFeatureId {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 80) return false;
  return BUILT_IN_SET.has(trimmed) || trimmed.startsWith('custom:');
}

export function buildDefaultDashboardOrder(
  customTrackers: CustomTracker[] = []
): HomeFeatureId[] {
  const seen = new Set<HomeFeatureId>();
  const order: HomeFeatureId[] = [];
  for (const id of DEFAULT_DASHBOARD_FEATURE_ORDER) {
    if (!seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  }
  for (const tracker of customTrackers) {
    if (!tracker || typeof tracker.id !== 'string' || !tracker.id.trim()) continue;
    const key = `custom:${tracker.id}` as HomeFeatureId;
    if (!seen.has(key)) {
      seen.add(key);
      order.push(key);
    }
  }
  return order;
}

/**
 * Reconciles a persisted card order with the current built-in features and user's custom trackers.
 * - Preserves user's relative order without duplicates.
 * - Drops stale custom tracker IDs that no longer exist.
 * - Appends any newly added built-in features or newly created custom trackers cleanly.
 */
export function reconcileDashboardOrder(
  savedOrder: string[] | null | undefined,
  customTrackers: CustomTracker[] = []
): HomeFeatureId[] {
  const validTrackerKeys = new Set<string>(
    customTrackers
      .filter((t) => t && typeof t.id === 'string' && t.id.trim().length > 0)
      .map((t) => `custom:${t.id}`)
  );

  const isKnownActiveId = (id: string): id is HomeFeatureId =>
    BUILT_IN_SET.has(id) || validTrackerKeys.has(id);

  const out: HomeFeatureId[] = [];
  const seen = new Set<string>();

  if (Array.isArray(savedOrder)) {
    for (const raw of savedOrder) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (!trimmed || seen.has(trimmed) || !isKnownActiveId(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
  }

  for (const id of buildDefaultDashboardOrder(customTrackers)) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }

  return out;
}

/**
 * Moves activeId to the slot currently occupied by overId (arrayMove behavior).
 */
export function reorderDashboardOrder(
  currentOrder: HomeFeatureId[],
  activeId: HomeFeatureId,
  overId: HomeFeatureId
): HomeFeatureId[] {
  if (activeId === overId) return currentOrder;
  const fromIndex = currentOrder.indexOf(activeId);
  const toIndex = currentOrder.indexOf(overId);
  if (fromIndex === -1 || toIndex === -1) return currentOrder;

  const next = [...currentOrder];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Moves a visible dashboard item one visible step earlier ('up') or later ('down'),
 * stepping cleanly over any hidden items so a single press always produces a visible move.
 */
export function moveVisibleDashboardItem(
  currentOrder: HomeFeatureId[],
  visibleIds: HomeFeatureId[],
  itemId: HomeFeatureId,
  direction: 'up' | 'down'
): HomeFeatureId[] {
  const visIndex = visibleIds.indexOf(itemId);
  if (visIndex === -1) return currentOrder;
  const targetVisIndex = direction === 'up' ? visIndex - 1 : visIndex + 1;
  if (targetVisIndex < 0 || targetVisIndex >= visibleIds.length) {
    return currentOrder;
  }
  const targetId = visibleIds[targetVisIndex];
  return reorderDashboardOrder(currentOrder, itemId, targetId);
}

export function ordersEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
