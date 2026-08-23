/* exported setupLauncherPositioning */

// Vertical position: stored as a ratio of viewport height (not raw pixels)
// so it carries over between pages/sites and stays sane across different
// window sizes. Returns clampTop so launcherDrag.js can keep drag moves
// on-screen the same way.
const setupLauncherPositioning = (hit) => {
  const clampTop = (top) =>
    Math.min(
      Math.max(top, EDGE_MARGIN),
      window.innerHeight - ICON_SIZE - EDGE_MARGIN,
    );

  const applyTopRatio = (ratio) => {
    hit.style.top = `${clampTop(ratio * window.innerHeight - ICON_SIZE / 2)}px`;
  };

  // Vertically centered until (if) a stored position loads.
  applyTopRatio(0.5);

  if (chrome.storage?.local) {
    chrome.storage.local.get(STORAGE_KEY, (result) => {
      const ratio = result?.[STORAGE_KEY];
      if (typeof ratio === "number") applyTopRatio(ratio);
    });
  }

  window.addEventListener("resize", () => {
    hit.style.top = `${clampTop(parseFloat(hit.style.top || "0"))}px`;
  });

  return clampTop;
};
