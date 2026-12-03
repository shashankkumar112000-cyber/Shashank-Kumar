import { getAuthMutationHeaders } from './authClient';

export async function fetchBackendDashboardOrder(): Promise<string[] | null> {
  try {
    const res = await fetch('/api/user/dashboard-layout', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { order?: unknown };
    if (!Array.isArray(data.order)) return null;
    return data.order.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
  } catch {
    return null;
  }
}

export async function saveBackendDashboardOrder(order: string[]): Promise<string[] | null> {
  try {
    const res = await fetch('/api/user/dashboard-layout', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify({ order }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { order?: unknown };
    if (!Array.isArray(data.order)) return null;
    return data.order.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
  } catch {
    return null;
  }
}
