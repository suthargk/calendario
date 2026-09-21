import { useEffect, useState } from "react";

import axios from "axios";

import { isPlacesConfigured, reportPlacesNotConfigured, searchPlaces } from "../../store/services";

const DEBOUNCE_MS = 250;
// Google Calendar doesn't suggest until a couple of characters are in, and
// every request is billed.
const MIN_QUERY_LENGTH = 2;

// Places matching what's been typed in the location field. `enabled` lets the
// field pause it — while unfocused, or right after a pick fills the field
// with the chosen address (which would otherwise search for that address).
export default function useLocationSuggestions({ query, language, enabled }) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const trimmed = query.trim();
  const isWanted = enabled && trimmed.length >= MIN_QUERY_LENGTH;
  const isConfigured = isPlacesConfigured();
  const isActive = isWanted && isConfigured;

  useEffect(() => {
    if (isWanted && !isConfigured) reportPlacesNotConfigured();
  }, [isWanted, isConfigured]);

  useEffect(() => {
    if (!isActive) {
      setSuggestions([]);
      setIsSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsSearching(true);
    // Debounced, and a search superseded by more typing is aborted; the last
    // answer stays on screen meanwhile so the list doesn't flicker.
    const timer = setTimeout(async () => {
      try {
        setSuggestions(await searchPlaces(trimmed, { language, signal: controller.signal }));
        setIsSearching(false);
      } catch (error) {
        if (!axios.isCancel(error)) setIsSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isActive, trimmed, language]);

  return { suggestions: isActive ? suggestions : [], isSearching };
}
