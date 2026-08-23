import { borderColor } from "./borderColor";

export const subtleBgColor = {
  red: { light: `bg-red-50/40`, darkMode: { dark: `dark:bg-red-950/40` } },
  orange: {
    light: `bg-orange-50/40`,
    darkMode: { dark: `dark:bg-orange-950/40` },
  },
  blue: { light: `bg-blue-50/40`, darkMode: { dark: `dark:bg-blue-950/40` } },
  violet: {
    light: `bg-violet-50/40`,
    darkMode: { dark: `dark:bg-violet-950/40` },
  },
  indigo: {
    light: `bg-indigo-50/40`,
    darkMode: { dark: `dark:bg-indigo-950/40` },
  },
  amber: {
    light: `bg-amber-50/40`,
    darkMode: { dark: `dark:bg-amber-950/40` },
  },
  yellow: {
    light: `bg-yellow-50/40`,
    darkMode: { dark: `dark:bg-yellow-950/40` },
  },
  lime: { light: `bg-lime-50/40`, darkMode: { dark: `dark:bg-lime-950/40` } },
  green: {
    light: `bg-green-50/40`,
    darkMode: { dark: `dark:bg-green-950/40` },
  },
  cyan: { light: `bg-cyan-50/40`, darkMode: { dark: `dark:bg-cyan-950/40` } },
  sky: { light: `bg-sky-50/40`, darkMode: { dark: `dark:bg-sky-950/40` } },
  purple: {
    light: `bg-purple-50/40`,
    darkMode: { dark: `dark:bg-purple-950/40` },
  },
  fuchsia: {
    light: `bg-fuchsia-50/40`,
    darkMode: { dark: `dark:bg-fuchsia-950/40` },
  },
  pink: { light: `bg-pink-50/40`, darkMode: { dark: `dark:bg-pink-950/40` } },
  rose: { light: `bg-rose-50/40`, darkMode: { dark: `dark:bg-rose-950/40` } },
  emerald: {
    light: `bg-emerald-50/40`,
    darkMode: { dark: `dark:bg-emerald-950/40` },
  },
  teal: { light: `bg-teal-50/40`, darkMode: { dark: `dark:bg-teal-950/40` } },
};

export const ringColor = {
  red: {
    light: `ring-red-200`,
    dark: `ring-red-500`,
    darkMode: { dark: "dark:ring-red-400" },
  },
  orange: {
    light: `ring-orange-200`,
    dark: `ring-orange-500`,
    darkMode: { dark: "dark:ring-orange-400" },
  },
  blue: {
    light: `ring-blue-200`,
    dark: `ring-blue-500`,
    darkMode: { dark: "dark:ring-blue-400" },
  },
  violet: {
    light: `ring-violet-200`,
    dark: `ring-violet-500`,
    darkMode: { dark: "dark:ring-violet-400" },
  },
  indigo: {
    light: `ring-indigo-200`,
    dark: `ring-indigo-500`,
    darkMode: { dark: "dark:ring-indigo-400" },
  },
  amber: {
    light: `ring-amber-200`,
    dark: `ring-amber-500`,
    darkMode: { dark: "dark:ring-amber-400" },
  },
  yellow: {
    light: `ring-yellow-200`,
    dark: `ring-yellow-500`,
    darkMode: { dark: "dark:ring-yellow-400" },
  },
  lime: {
    light: `ring-lime-200`,
    dark: `ring-lime-500`,
    darkMode: { dark: "dark:ring-lime-400" },
  },
  green: {
    light: `ring-green-200`,
    dark: `ring-green-500`,
    darkMode: { dark: "dark:ring-green-400" },
  },
  cyan: {
    light: `ring-cyan-200`,
    dark: `ring-cyan-500`,
    darkMode: { dark: "dark:ring-cyan-400" },
  },
  sky: {
    light: `ring-sky-200`,
    dark: `ring-sky-500`,
    darkMode: { dark: "dark:ring-sky-400" },
  },
  purple: {
    light: `ring-purple-200`,
    dark: `ring-purple-500`,
    darkMode: { dark: "dark:ring-purple-400" },
  },
  fuchsia: {
    light: `ring-fuchsia-200`,
    dark: `ring-fuchsia-500`,
    darkMode: { dark: "dark:ring-fuchsia-400" },
  },
  pink: {
    light: `ring-pink-200`,
    dark: `ring-pink-500`,
    darkMode: { dark: "dark:ring-pink-400" },
  },
  rose: {
    light: `ring-rose-200`,
    dark: `ring-rose-500`,
    darkMode: { dark: "dark:ring-rose-400" },
  },
  emerald: {
    light: `ring-emerald-200`,
    dark: `ring-emerald-500`,
    darkMode: { dark: "dark:ring-emerald-400" },
  },
  teal: {
    light: `ring-teal-200`,
    dark: `ring-teal-500`,
    darkMode: { dark: "dark:ring-teal-400" },
  },
};

export const getEventLeftBorderColorClass = (color, isOngoing) =>
  isOngoing
    ? "border-l-green-500 dark:border-l-green-400"
    : borderColor[color].dark.replace("border-", "border-l-");

export const shadowRadientColor = {
  slate: "dark:shadow-[rgb(100,116,139)_0px_0px_8px_1px]",
  gray: "dark:shadow-[rgb(107,114,128)_0px_0px_8px_1px]",
  zinc: "dark:shadow-[rgb(113,113,122)_0px_0px_8px_1px]",
  neutral: "dark:shadow-[rgb(115,115,115)_0px_0px_8px_1px]",
  stone: "dark:shadow-[rgb(120,113,108)_0px_0px_8px_1px]",
  orange: "dark:shadow-[rgb(249,115,22)_0px_0px_8px_1px]",
  amber: "dark:shadow-[rgb(245,158,11)_0px_0px_8px_1px]",
  yellow: "dark:shadow-[rgb(234,179,8)_0px_0px_8px_1px]",
  lime: "dark:shadow-[rgb(132,204,22)_0px_0px_8px_1px]",
  green: "dark:shadow-[rgb(34,197,94)_0px_0px_8px_1px]",
  emerald: "dark:shadow-[rgb(16,185,129)_0px_0px_8px_1px]",
  teal: "dark:shadow-[rgb(20,184,166)_0px_0px_8px_1px]",
  cyan: "dark:shadow-[rgb(6,182,212)_0px_0px_8px_1px]",
  sky: "dark:shadow-[rgb(14,165,233)_0px_0px_8px_1px]",
  blue: "dark:shadow-[rgb(59,130,246)_0px_0px_8px_1px]",
  indigo: "dark:shadow-[rgb(99,102,241)_0px_0px_8px_1px]",
  violet: "dark:shadow-[rgb(139,92,246)_0px_0px_8px_1px]",
  purple: "dark:shadow-[rgb(168,85,247)_0px_0px_8px_1px]",
  fuchsia: "dark:shadow-[rgb(217,70,239)_0px_0px_8px_1px]",
  pink: "dark:shadow-[rgb(236,72,153)_0px_0px_8px_1px]",
  rose: "dark:shadow-[rgb(244,63,94)_0px_0px_8px_1px]",
  red: "dark:shadow-[rgb(239,68,68)_0px_0px_8px_1px]",
};
