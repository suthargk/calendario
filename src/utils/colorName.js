// Maps an arbitrary calendar hex color to the i18n key of its nearest
// human color name ("#039be5" -> "colorBlue"). Providers expose only a hex
// value, but the info panel wants a readable label next to the swatch.
const HUE_NAME_KEYS = [
  [15, "colorRed"],
  [40, "colorOrange"],
  [68, "colorYellow"],
  [150, "colorGreen"],
  [198, "colorTeal"],
  [258, "colorBlue"],
  [290, "colorPurple"],
  [345, "colorPink"],
  [360, "colorRed"],
];

export const getColorNameKey = (hex) => {
  const match = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!match) return null;

  const value = parseInt(match[1], 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;

  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  if (saturation < 0.12) {
    if (lightness > 0.9) return "colorWhite";
    if (lightness < 0.1) return "colorBlack";
    return "colorGray";
  }

  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;

  // Dark oranges/yellows read as brown, not orange.
  if (hue >= 15 && hue < 68 && lightness < 0.35) return "colorBrown";

  return HUE_NAME_KEYS.find(([maxHue]) => hue < maxHue)[1];
};
