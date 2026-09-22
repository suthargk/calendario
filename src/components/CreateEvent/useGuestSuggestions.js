import { useEffect, useRef, useState } from "react";

import {
  forgetPeopleToken,
  hasPeopleAccess,
  isPeopleApiSupported,
  requestPeopleAccess,
  searchPeople,
} from "../../store/services";

const DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 6;

// Who to suggest as a guest for what's been typed: Google contacts and people
// the user has emailed, once the user has allowed access, then anyone they've
// shared an event with. Until access is granted only that last, local list is
// available.
//
// `access` is "unsupported" (no Chrome Identity, e.g. a dev tab), "checking",
// "needed" (not yet allowed) or "granted". `problem` says why a search came
// back empty when Google refused it: "disabled" (the People API isn't enabled
// for the app), "scope" (the permission didn't take), "auth" (the earlier
// permission is gone, e.g. after signing out) or "other".
export default function useGuestSuggestions({ query, localContacts, excluded }) {
  const [access, setAccess] = useState(isPeopleApiSupported() ? "checking" : "unsupported");
  const [remote, setRemote] = useState([]);
  const [problem, setProblem] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  // A "wrong scopes" or "no longer authorised" refusal is answered once by
  // asking for access again; if that doesn't fix it, asking again won't
  // either, so it's reported instead.
  const hasRetriedScope = useRef(false);
  const trimmed = query.trim();

  useEffect(() => {
    if (access !== "checking") return undefined;
    let cancelled = false;
    hasPeopleAccess().then((granted) => {
      if (!cancelled) setAccess(granted ? "granted" : "needed");
    });
    return () => {
      cancelled = true;
    };
  }, [access]);

  useEffect(() => {
    if (access !== "granted" || !trimmed) {
      setRemote([]);
      setProblem(null);
      setIsSearching(false);
      return undefined;
    }

    let cancelled = false;
    setIsSearching(true);
    // Debounced, and a search superseded by more typing is dropped; the last
    // answer stays on screen meanwhile so the list doesn't flicker.
    const timer = setTimeout(async () => {
      try {
        const { results, problem: refused } = await searchPeople(trimmed);
        if (cancelled) return;
        setRemote(results);
        setProblem(refused);
        if ((refused === "scope" || refused === "auth") && !hasRetriedScope.current) {
          hasRetriedScope.current = true;
          await forgetPeopleToken();
          setProblem(null);
          setAccess("needed");
        }
      } catch {
        if (!cancelled) setRemote([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [access, trimmed]);

  const requestAccess = async () => {
    setProblem(null);
    setAccess((await requestPeopleAccess()) ? "granted" : "needed");
  };

  const needle = trimmed.toLowerCase();
  const local = localContacts
    .filter((email) => !needle || email.includes(needle))
    .map((email) => ({ email, name: null, photoUrl: null }));

  const seen = new Set(excluded);
  const suggestions = [...remote, ...local]
    .filter(({ email }) => !seen.has(email) && seen.add(email))
    .slice(0, MAX_SUGGESTIONS);

  return { suggestions, access, problem, isSearching, requestAccess };
}
