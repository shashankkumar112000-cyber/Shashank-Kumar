import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Bus,
  Car,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
} from 'lucide-react';
import {
  formatDistanceMeters,
  formatDurationMillis,
  INDIA_OVERVIEW_CENTER,
  isGoogleMapsKeyConfigured,
  MAPS_ATTRIBUTION_IDS,
  MAPS_DEMO_MAP_ID,
  placeToSummary,
  reportIfMapsQuotaError,
  type ResolvedPlaceSummary,
  type SupportedTravelMode,
} from '../services/googleMapsHelper';
import { VaaniPlaceAutocompleteInput } from './VaaniPlaceAutocompleteInput';

interface VaaniPlaceMapCardProps {
  placeQuery: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  showDirectionsControls?: boolean;
  onOpenFullMaps?: (query: string) => void;
}

interface RouteOverlayControllerProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  travelMode: SupportedTravelMode;
  onRouteComputed: (summary: { distanceMeters: number; durationMillis: number } | null, error?: string | null) => void;
}

const TRAVEL_MODES: Array<{
  id: SupportedTravelMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'DRIVING', label: 'Drive', icon: <Car className="w-3.5 h-3.5" /> },
  { id: 'TWO_WHEELER', label: '2-Wheeler', icon: <Bike className="w-3.5 h-3.5" /> },
  { id: 'TRANSIT', label: 'Transit', icon: <Bus className="w-3.5 h-3.5" /> },
  { id: 'WALKING', label: 'Walk', icon: <Footprints className="w-3.5 h-3.5" /> },
];

const RouteOverlayController: React.FC<RouteOverlayControllerProps> = ({
  origin,
  destination,
  travelMode,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    let cancelled = false;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin,
      destination,
      travelMode: travelMode as google.maps.TravelModeString,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        if (!routes || routes.length === 0) {
          onRouteComputed(null, 'No route found for this travel mode.');
          return;
        }
        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly) => {
          poly.setOptions({
            strokeColor: '#0f766e',
            strokeWeight: 6,
            strokeOpacity: 0.9,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        onRouteComputed(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
          },
          null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        reportIfMapsQuotaError(err);
        onRouteComputed(
          null,
          err instanceof Error && err.message
            ? err.message
            : 'Unable to calculate route for this travel mode.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, travelMode, onRouteComputed]);

  return null;
};

const ViewportController: React.FC<{ place: ResolvedPlaceSummary | null }> = ({ place }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !place) return;
    if (place.viewport) {
      map.fitBounds(place.viewport);
    } else {
      map.panTo(place.location);
      map.setZoom(15);
    }
  }, [map, place]);

  return null;
};

export const VaaniPlaceMapCard: React.FC<VaaniPlaceMapCardProps> = ({
  placeQuery,
  title,
  subtitle,
  compact = false,
  showDirectionsControls = true,
  onOpenFullMaps,
}) => {
  const keyConfigured = isGoogleMapsKeyConfigured();
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlaceSummary | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const [destMarkerRef, destMarker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [originText, setOriginText] = useState('');
  const [originLocation, setOriginLocation] = useState<google.maps.LatLngLiteral | null>(null);
  const [originLabel, setOriginLabel] = useState<string>('Starting Point');
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<SupportedTravelMode>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<{
    distanceMeters: number;
    durationMillis: number;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    if (!keyConfigured || !placesLib || !placeQuery.trim()) return;
    let cancelled = false;
    setResolving(true);
    setResolveError(null);

    placesLib.Place.searchByText({
      textQuery: placeQuery.trim(),
      fields: [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'viewport',
        'rating',
        'userRatingCount',
        'primaryTypeDisplayName',
        'googleMapsURI',
      ],
      maxResultCount: 1,
      region: 'IN',
    })
      .then(({ places }) => {
        if (cancelled) return;
        const first = places?.[0];
        const summary = first ? placeToSummary(first) : null;
        if (summary) {
          setResolvedPlace(summary);
          setInfoOpen(true);
        } else {
          setResolvedPlace(null);
          setResolveError('Could not find exact map coordinates for this address.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        reportIfMapsQuotaError(err);
        setResolveError('Unable to look up this location on Google Maps right now.');
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keyConfigured, placesLib, placeQuery]);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Geolocation is not supported in this browser.');
      return;
    }
    setLocatingUser(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        setOriginLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setOriginLabel('Your Current Location');
        setOriginText('Your Current Location');
        setDirectionsOpen(true);
      },
      (err) => {
        setLocatingUser(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. You can type a starting city or landmark instead.'
            : 'Could not determine your current location. Please type a starting point.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleRouteComputed = useCallback(
    (
      summary: { distanceMeters: number; durationMillis: number } | null,
      err?: string | null
    ) => {
      setRouteSummary(summary);
      setRouteError(err ?? null);
    },
    []
  );

  if (!keyConfigured) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1">
        <p className="font-bold text-slate-900">Google Maps Preview Unavailable</p>
        <p className="text-xs text-slate-600">
          Location: {subtitle || placeQuery}
        </p>
      </div>
    );
  }

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
        Unable to load Google Maps right now. Please check your network or API configuration.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden space-y-0">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4 text-teal-700" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 truncate">
              {title || resolvedPlace?.displayName || placeQuery}
            </p>
            <p className="text-xs text-slate-600 truncate">
              {resolvedPlace?.formattedAddress || subtitle || placeQuery}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showDirectionsControls && (
            <button
              type="button"
              onClick={() => setDirectionsOpen((prev) => !prev)}
              className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                directionsOpen
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-white hover:bg-teal-50 border-teal-200 text-teal-900'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{directionsOpen ? 'Hide Directions' : 'Directions'}</span>
            </button>
          )}
          {resolvedPlace?.googleMapsURI && (
            <a
              href={resolvedPlace.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Open Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {onOpenFullMaps && (
            <button
              type="button"
              onClick={() => onOpenFullMaps(placeQuery)}
              className="min-h-[36px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Full Explorer</span>
            </button>
          )}
        </div>
      </div>

      {/* Directions Bar */}
      {showDirectionsControls && directionsOpen && (
        <div className="p-3.5 bg-teal-50/50 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <VaaniPlaceAutocompleteInput
              value={originText}
              onChangeValue={setOriginText}
              onSelectPlace={(p) => {
                setOriginLocation(p.location);
                setOriginLabel(p.displayName);
                setLocationError(null);
              }}
              placeholder="Enter starting address, station, or city..."
              ariaLabel="Starting point for directions"
              className="flex-1"
            />
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locatingUser}
              className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors disabled:opacity-60"
            >
              {locatingUser ? (
                <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
              ) : (
                <Crosshair className="w-4 h-4 text-teal-700" />
              )}
              <span>Use My Location</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {TRAVEL_MODES.map((m) => {
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {routeSummary && (
              <div className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-950 tabular-nums">
                {formatDistanceMeters(routeSummary.distanceMeters)} ·{' '}
                {formatDurationMillis(routeSummary.durationMillis)}
              </div>
            )}
          </div>

          {locationError && (
            <p className="text-xs font-semibold text-amber-800">{locationError}</p>
          )}
          {routeError && (
            <p className="text-xs font-semibold text-rose-700">{routeError}</p>
          )}
        </div>
      )}

      {/* Interactive Map Canvas (Explicit height required per CF2) */}
      <div className={`relative w-full ${compact ? 'h-[250px]' : 'h-[300px] sm:h-[360px]'}`}>
        {resolving && (
          <div className="absolute inset-0 z-10 bg-white/75 backdrop-blur-2xs flex items-center justify-center gap-2 text-xs font-bold text-slate-700">
            <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
            <span>Locating on Google Maps...</span>
          </div>
        )}

        <GoogleMap
          mapId={MAPS_DEMO_MAP_ID}
          defaultCenter={resolvedPlace?.location ?? INDIA_OVERVIEW_CENTER}
          defaultZoom={resolvedPlace ? 15 : 5}
          gestureHandling="greedy"
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={true}
          internalUsageAttributionIds={MAPS_ATTRIBUTION_IDS}
          style={{ width: '100%', height: '100%' }}
        >
          {!originLocation && <ViewportController place={resolvedPlace} />}

          {resolvedPlace && (
            <>
              <AdvancedMarker
                ref={destMarkerRef}
                position={resolvedPlace.location}
                title={resolvedPlace.displayName}
                onClick={() => setInfoOpen(true)}
              >
                <Pin background="#0f766e" borderColor="#134e4a" glyphColor="#ffffff" />
              </AdvancedMarker>

              {infoOpen && destMarker && (
                <InfoWindow anchor={destMarker} onCloseClick={() => setInfoOpen(false)} maxWidth={240}>
                  <div className="space-y-1 p-0.5 text-slate-900">
                    <p className="text-xs font-extrabold leading-snug">
                      {title || resolvedPlace.displayName}
                    </p>
                    {resolvedPlace.formattedAddress && (
                      <p className="text-[11px] text-slate-600 leading-snug">
                        {resolvedPlace.formattedAddress}
                      </p>
                    )}
                    {resolvedPlace.rating !== null && resolvedPlace.rating !== undefined && (
                      <p className="text-[11px] font-bold text-amber-700">
                        ★ {resolvedPlace.rating.toFixed(1)}
                        {resolvedPlace.userRatingCount
                          ? ` (${resolvedPlace.userRatingCount})`
                          : ''}
                      </p>
                    )}
                  </div>
                </InfoWindow>
              )}
            </>
          )}

          {originLocation && (
            <AdvancedMarker position={originLocation} title={originLabel}>
              <Pin background="#2563eb" borderColor="#1e3a8a" glyphColor="#ffffff" />
            </AdvancedMarker>
          )}

          {originLocation && resolvedPlace && (
            <RouteOverlayController
              origin={originLocation}
              destination={resolvedPlace.location}
              travelMode={travelMode}
              onRouteComputed={handleRouteComputed}
            />
          )}
        </GoogleMap>
      </div>

      {resolveError && (
        <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 text-xs font-medium text-amber-900">
          {resolveError}
        </div>
      )}
    </div>
  );
};
