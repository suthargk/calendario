// Accent-colored classes shared by call-to-action surfaces (search's Next up
// card and filter sheet, Settings' Integrations tab). Each map is spelled
// out per accent so Tailwind's scanner emits every class — a template-built
// name like `bg-${accent}-600` never appears in source. `indigo` reproduces
// the design mockups exactly; the other accents keep the same structure,
// with solid buttons at whichever shade keeps white text at 4.5:1 or better.

// A filled button with white text.
export const ACCENT_SOLID = {
  indigo: "bg-[#5a57e7] hover:bg-[#4f4cd9]",
  blue: "bg-blue-600 hover:bg-blue-700",
  rose: "bg-rose-600 hover:bg-rose-700",
  green: "bg-green-700 hover:bg-green-800",
  teal: "bg-teal-700 hover:bg-teal-800",
  violet: "bg-violet-600 hover:bg-violet-700",
  orange: "bg-orange-700 hover:bg-orange-800",
};

// A picked option tile/pill: accent border over a soft accent fill.
export const ACCENT_SELECTED = {
  indigo: "border-indigo-500 bg-indigo-50 dark:border-[#5a60c8] dark:bg-[#232859]",
  blue: "border-blue-500 bg-blue-50 dark:border-blue-400/70 dark:bg-blue-500/20",
  rose: "border-rose-500 bg-rose-50 dark:border-rose-400/70 dark:bg-rose-500/20",
  green: "border-green-500 bg-green-50 dark:border-green-400/70 dark:bg-green-500/20",
  teal: "border-teal-500 bg-teal-50 dark:border-teal-400/70 dark:bg-teal-500/20",
  violet: "border-violet-500 bg-violet-50 dark:border-violet-400/70 dark:bg-violet-500/20",
  orange: "border-orange-500 bg-orange-50 dark:border-orange-400/70 dark:bg-orange-500/20",
};

// Accent text on the sheet's background (counts, Reset, active tab badge).
export const ACCENT_TEXT = {
  indigo: "text-indigo-600 dark:text-[#b4b7ff]",
  blue: "text-blue-600 dark:text-blue-300",
  rose: "text-rose-600 dark:text-rose-300",
  green: "text-green-600 dark:text-green-300",
  teal: "text-teal-600 dark:text-teal-300",
  violet: "text-violet-600 dark:text-violet-300",
  orange: "text-orange-600 dark:text-orange-300",
};

// The muted secondary line inside a picked tile.
export const ACCENT_SELECTED_HELPER = {
  indigo: "text-indigo-500 dark:text-[#c9cbff]",
  blue: "text-blue-600 dark:text-blue-200",
  rose: "text-rose-600 dark:text-rose-200",
  green: "text-green-600 dark:text-green-200",
  teal: "text-teal-600 dark:text-teal-200",
  violet: "text-violet-600 dark:text-violet-200",
  orange: "text-orange-600 dark:text-orange-200",
};

// The active tab's underline.
export const ACCENT_UNDERLINE = {
  indigo: "bg-indigo-500 dark:bg-[#8b8ff8]",
  blue: "bg-blue-500 dark:bg-blue-400",
  rose: "bg-rose-500 dark:bg-rose-400",
  green: "bg-green-500 dark:bg-green-400",
  teal: "bg-teal-500 dark:bg-teal-400",
  violet: "bg-violet-500 dark:bg-violet-400",
  orange: "bg-orange-500 dark:bg-orange-400",
};

// A soft accent button — tinted fill, faint accent border, accent text — for
// a secondary call to action that should still read as the accent (e.g.
// Integrations' Connect).
export const ACCENT_SOFT_BUTTON = {
  indigo: "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-[#3c3f81] dark:bg-[#232859] dark:text-[#c9cbff] dark:hover:bg-[#2b3170]",
  blue: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-200 dark:hover:bg-blue-500/20",
  rose: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20",
  green: "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-400/30 dark:bg-green-500/10 dark:text-green-200 dark:hover:bg-green-500/20",
  teal: "border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200 dark:hover:bg-teal-500/20",
  violet: "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-400/30 dark:bg-violet-500/10 dark:text-violet-200 dark:hover:bg-violet-500/20",
  orange: "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-400/30 dark:bg-orange-500/10 dark:text-orange-200 dark:hover:bg-orange-500/20",
};

export const accentClass = (map, accent) => map[accent] || map.indigo;
