export const RECENT_SEARCHES_STORAGE_KEY = "recent_searches";
const MAX_RECENT_SEARCHES = 4;

export const getRecentSearches = () => {
  try {
    const stored = JSON.parse(
      localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)
    );
    return Array.isArray(stored)
      ? stored.filter((item) => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

export const saveRecentSearch = (query) => {
  const trimmed = query.trim();
  if (!trimmed) return getRecentSearches();

  const updated = [
    trimmed,
    ...getRecentSearches().filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase()
    ),
  ].slice(0, MAX_RECENT_SEARCHES);

  localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const removeRecentSearch = (query) => {
  const updated = getRecentSearches().filter((item) => item !== query);
  localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const clearRecentSearches = () => {
  localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
  return [];
};
