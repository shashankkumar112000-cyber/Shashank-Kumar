import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import {
  placeToSummary,
  reportIfMapsQuotaError,
  type ResolvedPlaceSummary,
} from '../services/googleMapsHelper';

interface VaaniPlaceAutocompleteInputProps {
  value: string;
  onChangeValue: (val: string) => void;
  onSelectPlace: (place: ResolvedPlaceSummary) => void;
  placeholder?: string;
  inputId?: string;
  ariaLabel?: string;
  className?: string;
  regionBias?: string;
}

export const VaaniPlaceAutocompleteInput: React.FC<VaaniPlaceAutocompleteInputProps> = ({
  value,
  onChangeValue,
  onSelectPlace,
  placeholder = 'Search address, venue, station or landmark...',
  inputId,
  ariaLabel = 'Search location',
  className = '',
  regionBias = 'in',
}) => {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const suppressNextFetchRef = useRef(false);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectingIndex, setSelectingIndex] = useState<number | null>(null);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSuggestions([]);
    setDropdownOpen(false);
  }, []);

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  useEffect(() => {
    if (!placesLib) return;
    if (suppressNextFetchRef.current) {
      suppressNextFetchRef.current = false;
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setIsLoading(true);
        const request: google.maps.places.AutocompleteRequest = {
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: regionBias ? [regionBias] : undefined,
        };
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        if (cancelled) return;
        const list = res.suggestions ?? [];
        setSuggestions(list);
        setDropdownOpen(list.length > 0);
      } catch (err) {
        if (!cancelled) {
          reportIfMapsQuotaError(err);
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, value, regionBias]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion,
    index: number
  ) => {
    if (!suggestion.placePrediction) return;
    setSelectingIndex(index);
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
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
      });
      const summary = placeToSummary(place);
      const label =
        summary?.formattedAddress ||
        summary?.displayName ||
        suggestion.placePrediction.text.text;
      suppressNextFetchRef.current = true;
      onChangeValue(label);
      if (summary) {
        onSelectPlace(summary);
      }
      resetSession();
    } catch (err) {
      reportIfMapsQuotaError(err);
    } finally {
      setSelectingIndex(null);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => {
            onChangeValue(e.target.value);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setDropdownOpen(true);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
        />
        {isLoading || selectingIndex !== null ? (
          <Loader2 className="w-4 h-4 text-teal-700 animate-spin absolute right-3.5" />
        ) : value.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              onChangeValue('');
              resetSession();
            }}
            aria-label="Clear location search"
            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center absolute right-2"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {dropdownOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1.5 w-full rounded-2xl bg-white border border-slate-200 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100"
        >
          {suggestions.map((suggestion, idx) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            const mainText = pred.mainText?.text || pred.text.text;
            const secondaryText = pred.secondaryText?.text || '';
            return (
              <li key={pred.placeId || idx} role="option" aria-selected={selectingIndex === idx}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion, idx)}
                  disabled={selectingIndex !== null}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-teal-50/70 flex items-start gap-2.5 transition-colors disabled:opacity-60"
                >
                  <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{mainText}</p>
                    {secondaryText && (
                      <p className="text-xs text-slate-600 truncate">{secondaryText}</p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
