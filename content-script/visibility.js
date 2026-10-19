let host = null;

// Accepts either a bare domain or a "www."-prefixed one as a match for the
// same site — mirrors the www-stripping in PageLauncherExcludeSites.jsx's
// normalizeDomain, so an excluded entry blocks both forms regardless of
// which one the user typed or the page is actually served from.
const isHostExcluded = (hostname, excludedDomains) => {
  const hostLabel = hostname.toLowerCase().replace(/^www\./, "");
  return excludedDomains.some((raw) => {
    const domain = String(raw).trim().toLowerCase().replace(/^www\./, "");
    if (!domain) return false;
    return hostLabel === domain || hostLabel.endsWith(`.${domain}`);
  });
};

const updateVisibility = () => {
  chrome.storage.local.get(
    [OPEN_MODE_KEY, PAGE_LAUNCHER_ENABLED_KEY, EXCLUDED_DOMAINS_KEY],
    (result) => {
      const openMode = result?.[OPEN_MODE_KEY] ?? DEFAULT_OPEN_MODE;
      const isEnabled = result?.[PAGE_LAUNCHER_ENABLED_KEY] ?? true;
      const excludedDomains = Array.isArray(result?.[EXCLUDED_DOMAINS_KEY])
        ? result[EXCLUDED_DOMAINS_KEY]
        : DEFAULT_EXCLUDED_DOMAINS;
      const shouldShow =
        isEnabled &&
        openMode === "sidepanel" &&
        !isHostExcluded(window.location.hostname, excludedDomains);

      if (shouldShow && !host) {
        host = createLauncher();
        document.documentElement.appendChild(host);
      } else if (!shouldShow && host) {
        host.remove();
        host = null;
      }
    },
  );
};

updateVisibility();

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (OPEN_MODE_KEY in changes ||
      PAGE_LAUNCHER_ENABLED_KEY in changes ||
      EXCLUDED_DOMAINS_KEY in changes)
  ) {
    updateVisibility();
  }
});
