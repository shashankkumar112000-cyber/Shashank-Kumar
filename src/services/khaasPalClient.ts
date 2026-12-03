import type { KhaasPalInvitation, KhaasPalRsvpStatus } from '../types/vaani';
import { getAuthMutationHeaders } from './authClient';

export async function fetchBackendKhaasPalInvitations(): Promise<KhaasPalInvitation[]> {
  try {
    const res = await fetch('/api/khaas-pal/invitations', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { invitations?: KhaasPalInvitation[] };
    return Array.isArray(data.invitations) ? data.invitations : [];
  } catch {
    return [];
  }
}

export async function saveKhaasPalInvitationOnBackend(
  invitation: KhaasPalInvitation
): Promise<KhaasPalInvitation | null> {
  try {
    const res = await fetch('/api/khaas-pal/invitations', {
      method: 'POST',
      credentials: 'include',
      headers: getAuthMutationHeaders(),
      body: JSON.stringify({ invitation }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { invitation?: KhaasPalInvitation };
    return data.invitation ?? null;
  } catch {
    return null;
  }
}

export async function fetchSharedKhaasPalByCode(
  shareCode: string
): Promise<KhaasPalInvitation | null> {
  try {
    const res = await fetch(
      `/api/khaas-pal/shared/${encodeURIComponent(shareCode)}`,
      {
        credentials: 'include',
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { invitation?: KhaasPalInvitation };
    return data.invitation ?? null;
  } catch {
    return null;
  }
}

export async function submitSharedKhaasPalRsvp(
  shareCode: string,
  status: KhaasPalRsvpStatus
): Promise<KhaasPalInvitation | null> {
  try {
    const res = await fetch(
      `/api/khaas-pal/shared/${encodeURIComponent(shareCode)}/rsvp`,
      {
        method: 'POST',
        credentials: 'include',
        headers: getAuthMutationHeaders(),
        body: JSON.stringify({ status }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { invitation?: KhaasPalInvitation };
    return data.invitation ?? null;
  } catch {
    return null;
  }
}

export async function deleteKhaasPalInvitationOnBackend(
  id: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/khaas-pal/invitations/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthMutationHeaders(),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
