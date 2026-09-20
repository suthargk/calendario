import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import {
  bgColor,
  borderColor,
  iconBadgeBgColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../../color";

// The create-event sheet follows the user's accent color, so every accented
// surface resolves through this one place instead of hard-coding blue.
export default function useAccentClasses() {
  const { accentColor } = useContext(AccentColorContext);
  const fill = bgColor[accentColor];
  const soft = iconBadgeBgColor[accentColor];
  const text = textColor[accentColor];
  const outline = outlineColor[accentColor];
  const border = borderColor[accentColor];
  const tint = subtleBgColor[accentColor];

  return {
    solid: `${fill.light} ${fill.darkMode} text-white`,
    // Same fill without the text color, for elements drawn with it directly.
    fill: `${fill.light} ${fill.darkMode}`,
    soft: `${soft.light} ${soft.darkMode}`,
    // Faint wash + border for a highlighted (selected / focused) box.
    tint: `${tint.light} ${tint.darkMode.dark}`,
    border: `${border.light} ${border.darkMode.dark}`,
    text: `${text.dark} ${text.darkMode.dark}`,
    focus: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${outline.dark} ${outline.darkMode.dark}`,
  };
}
