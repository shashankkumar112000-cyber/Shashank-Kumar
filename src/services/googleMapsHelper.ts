import type { KhaasPalInvitation, LanguageCode, VaaniMessage } from '../types/vaani';

export const MAPS_ATTRIBUTION_IDS: string[] = ['gmp_mcp_codeassist_v1_aistudio'];
export const MAPS_DEMO_MAP_ID = 'DEMO_MAP_ID';

export const INDIA_OVERVIEW_CENTER: google.maps.LatLngLiteral = {
  lat: 23.2599,
  lng: 77.4126,
};

export type SupportedTravelMode = 'DRIVING' | 'TWO_WHEELER' | 'TRANSIT' | 'WALKING';

export interface ResolvedPlaceSummary {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  viewport?: google.maps.LatLngBounds | null;
  rating?: number | null;
  userRatingCount?: number | null;
  primaryTypeDisplayName?: string | null;
  googleMapsURI?: string | null;
}

export interface VaaniPlaceShortcut {
  id: string;
  label: string;
  sublabel: string;
  query: string;
  sourceTag: 'Travel' | 'Khaas Pal' | 'Local Store';
}

export function getGoogleMapsApiKey(): string {
  const raw = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isGoogleMapsKeyConfigured(): boolean {
  return getGoogleMapsApiKey().length > 0;
}

export function getMapsUiLanguage(language: LanguageCode): string {
  switch (language) {
    case 'hi':
      return 'hi';
    case 'mr':
      return 'mr';
    case 'ta':
      return 'ta';
    case 'te':
      return 'te';
    case 'bn':
      return 'bn';
    case 'gu':
      return 'gu';
    case 'kn':
      return 'kn';
    case 'pa':
      return 'pa';
    case 'ml':
      return 'ml';
    default:
      return 'en';
  }
}

/**
 * Tier 2 quota exhaustion check for Google Maps Platform JS SDK / Places / Routes calls.
 * Triggers the top-level gmp-quota-exceeded banner only on genuine quota/rate-limit errors,
 * never on empty results (ZERO_RESULTS) or ordinary missing-place errors.
 */
export function reportIfMapsQuotaError(err: unknown): boolean {
  if (!err || typeof window === 'undefined') return false;
  const record = typeof err === 'object' ? (err as Record<string, unknown>) : null;
  const status = record?.status;
  const code = record?.code;
  const message =
    err instanceof Error
      ? err.message
      : typeof record?.message === 'string'
        ? record.message
        : String(err);

  const isQuotaError =
    status === 429 ||
    code === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT' ||
    /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError|quota exceeded/i.test(
      message
    );

  if (isQuotaError) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

export function extractLatLngLiteral(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined
): google.maps.LatLngLiteral | null {
  if (!loc) return null;
  const maybeFn = loc as google.maps.LatLng;
  if (typeof maybeFn.lat === 'function' && typeof maybeFn.lng === 'function') {
    return { lat: maybeFn.lat(), lng: maybeFn.lng() };
  }
  const literal = loc as google.maps.LatLngLiteral;
  if (typeof literal.lat === 'number' && typeof literal.lng === 'number') {
    return { lat: literal.lat, lng: literal.lng };
  }
  return null;
}

export function placeToSummary(place: google.maps.places.Place): ResolvedPlaceSummary | null {
  const loc = extractLatLngLiteral(place.location);
  if (!loc) return null;
  return {
    id: place.id || `${loc.lat.toFixed(5)},${loc.lng.toFixed(5)}`,
    displayName: place.displayName || place.formattedAddress || 'Selected Place',
    formattedAddress: place.formattedAddress || '',
    location: loc,
    viewport: place.viewport ?? null,
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    primaryTypeDisplayName: place.primaryTypeDisplayName || null,
    googleMapsURI: place.googleMapsURI || null,
  };
}

export function formatDistanceMeters(meters: number | null | undefined): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters <= 0) {
    return '—';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMillis(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) {
    return '—';
  }
  const totalMins = Math.max(1, Math.round(ms / 60000));
  if (totalMins < 60) {
    return `${totalMins} min`;
  }
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

/**
 * Extracts real place queries already mentioned inside VaaniSetu cards
 * (IRCTC train messages, Khaas Pal invitations, Vatika local storefront)
 * so users can jump to Google Maps & Directions in one tap.
 * No coordinates are fabricated here; Google Places API (New) resolves them live.
 */
export function extractVaaniMapShortcuts(
  messages: VaaniMessage[],
  invitations: KhaasPalInvitation[]
): VaaniPlaceShortcut[] {
  const shortcuts: VaaniPlaceShortcut[] = [
    {
      id: 'shortcut-vatika-sitamarhi',
      label: 'Vatika – Sitamarhi',
      sublabel: 'Station Road, Near Mahavir Chowk, Sitamarhi',
      query: 'Mahavir Chowk, Station Road, Sitamarhi, Bihar 843302',
      sourceTag: 'Local Store',
    },
  ];

  const seenQueries = new Set<string>(['mahavir chowk, station road, sitamarhi, bihar 843302']);

  for (const msg of messages) {
    const combined = `${msg.sender} ${msg.title} ${msg.originalText}`;
    if (!/irctc|pnr|train/i.test(combined)) continue;
    const fromTo = msg.originalText.match(/From:\s*(.+?)\s+To:\s*([^.]+?)(?:\.|$)/i);
    if (fromTo?.[1]) {
      const cleanFrom = fromTo[1].replace(/\([^)]*\)/g, '').trim();
      const query = `${cleanFrom} Railway Station, India`;
      if (cleanFrom && !seenQueries.has(query.toLowerCase())) {
        seenQueries.add(query.toLowerCase());
        shortcuts.push({
          id: `shortcut-train-from-${msg.id}`,
          label: `${cleanFrom} Station`,
          sublabel: `Departure · ${msg.title}`,
          query,
          sourceTag: 'Travel',
        });
      }
    }
    if (fromTo?.[2]) {
      const cleanTo = fromTo[2].replace(/\([^)]*\)/g, '').trim();
      const query = `${cleanTo} Railway Station, India`;
      if (cleanTo && !seenQueries.has(query.toLowerCase())) {
        seenQueries.add(query.toLowerCase());
        shortcuts.push({
          id: `shortcut-train-to-${msg.id}`,
          label: `${cleanTo} Station`,
          sublabel: `Arrival · ${msg.title}`,
          query,
          sourceTag: 'Travel',
        });
      }
    }
  }

  for (const inv of invitations) {
    const cleanVenue = inv.venue?.trim();
    if (!cleanVenue || seenQueries.has(cleanVenue.toLowerCase())) continue;
    seenQueries.add(cleanVenue.toLowerCase());
    shortcuts.push({
      id: `shortcut-kp-${inv.id}`,
      label: inv.eventTitle,
      sublabel: cleanVenue,
      query: cleanVenue,
      sourceTag: 'Khaas Pal',
    });
    if (shortcuts.length >= 6) break;
  }

  return shortcuts;
}
