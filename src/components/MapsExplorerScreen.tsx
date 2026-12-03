import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Building2,
  Bus,
  Car,
  Compass,
  Crosshair,
  ExternalLink,
  Footprints,
  Hospital,
  Landmark,
  Loader2,
  MapPin,
  Navigation,
  Pill,
  Search,
  TrainFront,
  Utensils,
} from 'lucide-react';
import type { KhaasPalInvitation, VaaniMessage } from '../types/vaani';
import {
  extractVaaniMapShortcuts,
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

interface MapsExplorerScreenProps {
  initialQuery?: string;
  messages: VaaniMessage[];
  khaasPalInvitations: KhaasPalInvitation[];
}

interface NearbyCategoryOption {
  id: string;
  label: string;
  includedPrimaryTypes: string[];
  icon: React.ReactNode;
}

const NEARBY_CATEGORIES: NearbyCategoryOption[] = [
  {
    id: 'train_station',
    label: 'Stations',
    includedPrimaryTypes: ['train_station'],
    icon: <TrainFront className="w-3.5 h-3.5" />,
  },
  {
    id: 'hospital',
    label: 'Hospitals',
    includedPrimaryTypes: ['hospital'],
    icon: <Hospital className="w-3.5 h-3.5" />,
  },
  {
    id: 'bank',
    label: 'Banks & ATMs',
    includedPrimaryTypes: ['bank', 'atm'],
    icon: <Landmark className="w-3.5 h-3.5" />,
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy',
    includedPrimaryTypes: ['pharmacy'],
    icon: <Pill className="w-3.5 h-3.5" />,
  },
  {
    id: 'restaurant',
    label: 'Dining',
    includedPrimaryTypes: ['restaurant'],
    icon: <Utensils className="w-3.5 h-3.5" />,
  },
];

const TRAVEL_MODES: Array<{
  id: SupportedTravelMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'DRIVING', label: 'Drive', icon: <Car className="w-4 h-4" /> },
  { id: 'TWO_WHEELER', label: '2-Wheeler', icon: <Bike className="w-4 h-4" /> },
  { id: 'TRANSIT', label: 'Transit', icon: <Bus className="w-4 h-4" /> },
  { id: 'WALKING', label: 'Walk', icon: <Footprints className="w-4 h-4" /> },
];

const MapBoundsSync: React.FC<{
  focusPlace: ResolvedPlaceSummary | null;
  nearbyPlaces: ResolvedPlaceSummary[];
  routeActive: boolean;
}> = ({ focusPlace, nearbyPlaces, routeActive }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || routeActive) return;
    if (nearbyPlaces.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      if (focusPlace) {
        bounds.extend(focusPlace.location);
      }
      for (const p of nearbyPlaces) {
        bounds.extend(p.location);
      }
      map.fitBounds(bounds, 56);
      return;
    }
    if (focusPlace) {
      if (focusPlace.viewport) {
        map.fitBounds(focusPlace.viewport);
      } else {
        map.panTo(focusPlace.location);
        map.setZoom(15);
      }
    }
  }, [map, focusPlace, nearbyPlaces, routeActive]);

  return null;
};

const ExplorerRouteLayer: React.FC<{
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  travelMode: SupportedTravelMode;
  onResult: (summary: { distanceMeters: number; durationMillis: number } | null, error: string | null) => void;
}> = ({ origin, destination, travelMode, onResult }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;
    let cancelled = false;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: travelMode as google.maps.TravelModeString,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    })
      .then(({ routes }) => {
        if (cancelled) return;
        if (!routes || routes.length === 0) {
          onResult(null, 'No route found between these points for the selected mode.');
          return;
        }
        const primaryRoute = routes[0];
        const polylines = primaryRoute.createPolylines();
        polylines.forEach((p) => {
          p.setOptions({
            strokeColor: '#0f766e',
            strokeWeight: 6,
            strokeOpacity: 0.92,
          });
          p.setMap(map);
        });
        polylinesRef.current = polylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 56);
        }

        onResult(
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
        onResult(
          null,
          err instanceof Error && err.message
            ? err.message
            : 'Unable to calculate route right now.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, travelMode, onResult]);

  return null;
};

interface NearbyMarkerItemProps {
  place: ResolvedPlaceSummary;
  isSelected: boolean;
  onSelect: (place: ResolvedPlaceSummary) => void;
  onCloseInfo: () => void;
}

const NearbyMarkerItem: React.FC<NearbyMarkerItemProps> = ({
  place,
  isSelected,
  onSelect,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={isSelected ? '#b45309' : '#f59e0b'}
          borderColor="#78350f"
          glyphColor="#ffffff"
          scale={isSelected ? 1.15 : 0.95}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={240}>
          <div className="space-y-1 p-0.5 text-slate-900">
            <p className="text-xs font-extrabold leading-snug">{place.displayName}</p>
            {place.primaryTypeDisplayName && (
              <p className="text-[11px] font-semibold text-teal-800">
                {place.primaryTypeDisplayName}
              </p>
            )}
            {place.formattedAddress && (
              <p className="text-[11px] text-slate-600 leading-snug">
                {place.formattedAddress}
              </p>
            )}
            {place.rating !== null && place.rating !== undefined && (
              <p className="text-[11px] font-bold text-amber-700">
                ★ {place.rating.toFixed(1)}
                {place.userRatingCount ? ` (${place.userRatingCount})` : ''}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const MapsExplorerScreen: React.FC<MapsExplorerScreenProps> = ({
  initialQuery,
  messages,
  khaasPalInvitations,
}) => {
  const keyConfigured = isGoogleMapsKeyConfigured();
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const shortcuts = useMemo(
    () => extractVaaniMapShortcuts(messages, khaasPalInvitations),
    [messages, khaasPalInvitations]
  );

  const [searchText, setSearchText] = useState(
    initialQuery?.trim() || shortcuts[0]?.query || 'New Delhi Railway Station, India'
  );
  const [focusPlace, setFocusPlace] = useState<ResolvedPlaceSummary | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [primaryMarkerRef, primaryMarker] = useAdvancedMarkerRef();
  const [primaryInfoOpen, setPrimaryInfoOpen] = useState(true);

  const [activeNearbyCat, setActiveNearbyCat] = useState<string | null>(null);
  const [nearbyPlaces, setNearbyPlaces] = useState<ResolvedPlaceSummary[]>([]);
  const [selectedNearbyId, setSelectedNearbyId] = useState<string | null>(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);

  const [routeOriginText, setRouteOriginText] = useState('');
  const [routeOrigin, setRouteOrigin] = useState<google.maps.LatLngLiteral | null>(null);
  const [routeOriginLabel, setRouteOriginLabel] = useState('Starting Point');
  const [travelMode, setTravelMode] = useState<SupportedTravelMode>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<{
    distanceMeters: number;
    durationMillis: number;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const runTextSearch = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed || !placesLib) return;
      setSearching(true);
      setSearchError(null);
      setNearbyPlaces([]);
      setActiveNearbyCat(null);
      setSelectedNearbyId(null);

      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: trimmed,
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
        });
        const first = places?.[0];
        const summary = first ? placeToSummary(first) : null;
        if (summary) {
          setFocusPlace(summary);
          setPrimaryInfoOpen(true);
        } else {
          setSearchError('No matching place found. Try selecting a suggestion or entering a city name.');
        }
      } catch (err) {
        reportIfMapsQuotaError(err);
        setSearchError('Could not search Google Places right now. Please try again.');
      } finally {
        setSearching(false);
      }
    },
    [placesLib]
  );

  // Resolve initial place once Places library loads
  const initialResolvedRef = useRef(false);
  useEffect(() => {
    if (!placesLib || initialResolvedRef.current) return;
    initialResolvedRef.current = true;
    const defaultQuery =
      initialQuery?.trim() || shortcuts[0]?.query || 'New Delhi Railway Station, India';
    void runTextSearch(defaultQuery);
  }, [placesLib, initialQuery, shortcuts, runTextSearch]);

  const handleSearchNearby = async (cat: NearbyCategoryOption) => {
    if (!placesLib || !focusPlace) return;
    if (activeNearbyCat === cat.id) {
      setActiveNearbyCat(null);
      setNearbyPlaces([]);
      setSelectedNearbyId(null);
      setNearbyError(null);
      return;
    }

    setActiveNearbyCat(cat.id);
    setNearbyLoading(true);
    setNearbyError(null);
    setSelectedNearbyId(null);

    try {
      const { places } = await placesLib.Place.searchNearby({
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'primaryTypeDisplayName',
          'googleMapsURI',
        ],
        locationRestriction: {
          center: focusPlace.location,
          radius: 5000,
        },
        includedPrimaryTypes: cat.includedPrimaryTypes,
        maxResultCount: 8,
        rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
      });
      const summaries = (places ?? [])
        .map((p) => placeToSummary(p))
        .filter((p): p is ResolvedPlaceSummary => p !== null);
      setNearbyPlaces(summaries);
      if (summaries.length === 0) {
        setNearbyError(`No ${cat.label.toLowerCase()} found within 5 km of this location.`);
      }
    } catch (err) {
      reportIfMapsQuotaError(err);
      setNearbyPlaces([]);
      setNearbyError('Unable to load nearby places right now.');
    } finally {
      setNearbyLoading(false);
    }
  };

  const handleUseMyLocation = (target: 'search' | 'origin') => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoNotice('Browser geolocation is not available.');
      return;
    }
    setLocatingUser(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        const coords: google.maps.LatLngLiteral = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        if (target === 'origin') {
          setRouteOrigin(coords);
          setRouteOriginLabel('Your Current Location');
          setRouteOriginText('Your Current Location');
        } else {
          setFocusPlace({
            id: 'user-current-location',
            displayName: 'Your Current Location',
            formattedAddress: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
            location: coords,
          });
          setSearchText('Your Current Location');
          setPrimaryInfoOpen(true);
          setNearbyPlaces([]);
          setActiveNearbyCat(null);
        }
      },
      (err) => {
        setLocatingUser(false);
        setGeoNotice(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was declined. You can still search any place or address manually.'
            : 'Unable to fetch your current GPS coordinates.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleRouteResult = useCallback(
    (
      summary: { distanceMeters: number; durationMillis: number } | null,
      err: string | null
    ) => {
      setRouteSummary(summary);
      setRouteError(err);
    },
    []
  );

  if (!keyConfigured) {
    return (
      <section className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
          <Compass className="w-6 h-6 text-teal-700" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900">
          Google Maps API Key Required
        </h2>
        <p className="text-sm text-slate-600">
          Configure <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">VITE_GOOGLE_MAPS_API_KEY</code> in your environment to enable interactive maps, nearby place discovery, and route directions.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Search Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6 text-teal-700" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Jagah &amp; Raasta · Google Maps
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Search places, discover nearby essentials, and check travel routes for your trips and events.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleUseMyLocation('search')}
            disabled={locatingUser}
            className="min-h-[42px] px-3.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {locatingUser ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Crosshair className="w-4 h-4" />
            )}
            <span>My Location</span>
          </button>
        </div>

        {/* Autocomplete + Search Submit */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runTextSearch(searchText);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <VaaniPlaceAutocompleteInput
            value={searchText}
            onChangeValue={setSearchText}
            onSelectPlace={(summary) => {
              setFocusPlace(summary);
              setPrimaryInfoOpen(true);
              setSearchError(null);
              setNearbyPlaces([]);
              setActiveNearbyCat(null);
            }}
            placeholder="Search station, hospital, banquet hall, market or address..."
            ariaLabel="Search destination on Google Maps"
            className="flex-1"
          />
          <button
            type="submit"
            disabled={searching || !searchText.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Find Place</span>
          </button>
        </form>

        {/* Quick Shortcuts from VaaniSetu Messages / Events / Store */}
        {shortcuts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              From Your VaaniSetu Items
            </p>
            <div className="flex flex-wrap gap-2">
              {shortcuts.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setSearchText(sc.query);
                    void runTextSearch(sc.query);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-200 text-left transition-colors inline-flex items-center gap-2"
                >
                  <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-white border border-slate-200 text-teal-800">
                    {sc.sourceTag}
                  </span>
                  <span className="text-xs font-bold text-slate-800">{sc.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {geoNotice && (
          <p className="text-xs font-semibold text-amber-800">{geoNotice}</p>
        )}
        {searchError && (
          <p className="text-xs font-semibold text-rose-700">{searchError}</p>
        )}
      </section>

      {/* Nearby Essentials Filters */}
      {focusPlace && (
        <section className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            Nearby Within 5 km
          </span>
          <div className="flex flex-wrap gap-2">
            {NEARBY_CATEGORIES.map((cat) => {
              const active = activeNearbyCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => void handleSearchNearby(cat)}
                  disabled={nearbyLoading}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-amber-600 border-amber-600 text-white'
                      : 'bg-slate-50 hover:bg-amber-50 border-slate-200 text-slate-800'
                  }`}
                >
                  {cat.icon}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive Map Canvas */}
      <section className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        {apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE ? (
          <div className="p-6 bg-amber-50 text-sm text-amber-950">
            Unable to load Google Maps right now. Please check your network connection or API key quota.
          </div>
        ) : (
          <div className="relative w-full h-[360px] sm:h-[440px]">
            {(searching || nearbyLoading) && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-xl bg-white/95 border border-slate-200 shadow-md flex items-center gap-2 text-xs font-bold text-slate-800">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" />
                <span>{nearbyLoading ? 'Finding nearby places...' : 'Searching Google Maps...'}</span>
              </div>
            )}

            <GoogleMap
              mapId={MAPS_DEMO_MAP_ID}
              defaultCenter={focusPlace?.location ?? INDIA_OVERVIEW_CENTER}
              defaultZoom={focusPlace ? 14 : 5}
              gestureHandling="greedy"
              streetViewControl={true}
              fullscreenControl={true}
              mapTypeControl={true}
              internalUsageAttributionIds={MAPS_ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              <MapBoundsSync
                focusPlace={focusPlace}
                nearbyPlaces={nearbyPlaces}
                routeActive={Boolean(routeOrigin && focusPlace)}
              />

              {focusPlace && (
                <>
                  <AdvancedMarker
                    ref={primaryMarkerRef}
                    position={focusPlace.location}
                    title={focusPlace.displayName}
                    onClick={() => setPrimaryInfoOpen(true)}
                  >
                    <Pin background="#0f766e" borderColor="#134e4a" glyphColor="#ffffff" scale={1.15} />
                  </AdvancedMarker>

                  {primaryInfoOpen && primaryMarker && (
                    <InfoWindow
                      anchor={primaryMarker}
                      onCloseClick={() => setPrimaryInfoOpen(false)}
                      maxWidth={250}
                    >
                      <div className="space-y-1 p-0.5 text-slate-900">
                        <p className="text-xs font-extrabold leading-snug">
                          {focusPlace.displayName}
                        </p>
                        {focusPlace.formattedAddress && (
                          <p className="text-[11px] text-slate-600 leading-snug">
                            {focusPlace.formattedAddress}
                          </p>
                        )}
                        {focusPlace.rating !== null && focusPlace.rating !== undefined && (
                          <p className="text-[11px] font-bold text-amber-700">
                            ★ {focusPlace.rating.toFixed(1)}
                            {focusPlace.userRatingCount ? ` (${focusPlace.userRatingCount})` : ''}
                          </p>
                        )}
                      </div>
                    </InfoWindow>
                  )}
                </>
              )}

              {nearbyPlaces.map((np) => (
                <NearbyMarkerItem
                  key={np.id}
                  place={np}
                  isSelected={selectedNearbyId === np.id}
                  onSelect={(p) => setSelectedNearbyId(p.id)}
                  onCloseInfo={() => setSelectedNearbyId(null)}
                />
              ))}

              {routeOrigin && (
                <AdvancedMarker position={routeOrigin} title={routeOriginLabel}>
                  <Pin background="#2563eb" borderColor="#1e3a8a" glyphColor="#ffffff" />
                </AdvancedMarker>
              )}

              {routeOrigin && focusPlace && (
                <ExplorerRouteLayer
                  origin={routeOrigin}
                  destination={focusPlace.location}
                  travelMode={travelMode}
                  onResult={handleRouteResult}
                />
              )}
            </GoogleMap>
          </div>
        )}

        {/* Active Place Summary Footer */}
        {focusPlace && (
          <div className="p-4 sm:p-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-teal-700" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  {focusPlace.displayName}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  {focusPlace.formattedAddress}
                </p>
                {focusPlace.rating !== null && focusPlace.rating !== undefined && (
                  <p className="text-xs font-bold text-amber-700 mt-0.5">
                    ★ {focusPlace.rating.toFixed(1)}
                    {focusPlace.userRatingCount
                      ? ` (${focusPlace.userRatingCount.toLocaleString('en-IN')} reviews)`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            {focusPlace.googleMapsURI && (
              <a
                href={focusPlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-900 inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <span>View on Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* Nearby Places Results List */}
      {(nearbyPlaces.length > 0 || nearbyError) && (
        <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-700" />
            <span>Nearby Results</span>
          </h3>
          {nearbyError ? (
            <p className="text-sm text-slate-600">{nearbyError}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {nearbyPlaces.map((np) => {
                const selected = selectedNearbyId === np.id;
                return (
                  <button
                    key={np.id}
                    type="button"
                    onClick={() => setSelectedNearbyId(np.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-colors ${
                      selected
                        ? 'bg-amber-50 border-amber-400'
                        : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <p className="text-sm font-extrabold text-slate-900 truncate">
                      {np.displayName}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                      {np.formattedAddress}
                    </p>
                    {np.rating !== null && np.rating !== undefined && (
                      <p className="text-xs font-bold text-amber-700 mt-1">
                        ★ {np.rating.toFixed(1)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Route & Directions Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center">
              <Navigation className="w-5 h-5 text-sky-700" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Directions &amp; Travel Time
              </h3>
              <p className="text-xs text-slate-600">
                Destination: {focusPlace?.displayName || 'Select a place above'}
              </p>
            </div>
          </div>

          {routeOrigin && (
            <button
              type="button"
              onClick={() => {
                setRouteOrigin(null);
                setRouteOriginText('');
                setRouteSummary(null);
                setRouteError(null);
              }}
              className="text-xs font-bold text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-lg hover:bg-slate-100"
            >
              Clear Route
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <VaaniPlaceAutocompleteInput
            value={routeOriginText}
            onChangeValue={setRouteOriginText}
            onSelectPlace={(p) => {
              setRouteOrigin(p.location);
              setRouteOriginLabel(p.displayName);
              setRouteError(null);
            }}
            placeholder="Enter starting point (city, railway station, home landmark)..."
            ariaLabel="Route starting point"
            className="flex-1"
          />
          <button
            type="button"
            onClick={() => handleUseMyLocation('origin')}
            disabled={locatingUser}
            className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-900 inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <Crosshair className="w-4 h-4 text-teal-700" />
            <span>Start from My Location</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TRAVEL_MODES.map((m) => {
              const active = travelMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTravelMode(m.id)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {routeSummary && (
            <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-extrabold text-emerald-950 tabular-nums">
              {formatDistanceMeters(routeSummary.distanceMeters)} ·{' '}
              {formatDurationMillis(routeSummary.durationMillis)}
            </div>
          )}
        </div>

        {routeError && (
          <p className="text-xs font-semibold text-rose-700">{routeError}</p>
        )}
      </section>
    </div>
  );
};
