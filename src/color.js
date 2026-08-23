// This module used to be one large file of Tailwind color-class maps; it's
// now split by concern under colors/ but re-exported from here so every
// existing `from ".../color"` import keeps working unchanged.
export { bgColor, attendeeBgColor, iconBadgeBgColor } from './colors/bgColor';
export { borderColor, outlineColor } from './colors/borderColor';
export { colors, bgLinearGradientColor, HeadingTextColor } from './colors/colorPalette';
export { subtleBgColor, ringColor, getEventLeftBorderColorClass, shadowRadientColor } from './colors/subtleRingColor';
export { textColor } from './colors/textColor';
