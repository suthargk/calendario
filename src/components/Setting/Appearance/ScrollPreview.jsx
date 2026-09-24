import React, { useCallback, useEffect, useRef, useState } from "react";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";

import RefreshIcon from "../../../assets/icons/RefreshIcon";
import { useTranslation } from "../../../i18n";
import {
  getStoredTimeFormat,
  TIME_FORMAT_CHANGE_EVENT,
} from "../../../utils/timeFormat";
import useAccentClasses from "../../common/useAccentClasses";

// Geometry of the mock day (px): event rows are 36 tall with an 8 gap, the
// "now" row 20 tall. The list starts at 06:00 with the current time below the
// fold, then scrolls down so the red line ends up centered in the box.
const BOX_HEIGHT = 156;
const SCROLL_END = 160;
const SCROLL_MAX = 224;

const NOW_HOUR = 11;

// Hours are illustrative; `title` is a translation key, and rows without one
// are just skeleton bars so the scroll has somewhere to travel from/to.
const ROWS = [
  { hour: 6 },
  { hour: 7 },
  { hour: 8 },
  { hour: 9, title: "sampleEventStandup", color: "border-blue-500" },
  { hour: 10, title: "sampleEventDesignReview", color: "border-violet-500" },
  { now: true },
  { hour: 12, title: "sampleEventLunch", color: "border-green-500" },
  { hour: 13, title: "sampleEventClientSync", color: "border-blue-500" },
  { hour: 14 },
];

const formatTime = (hour, minute, format) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: format !== "24",
  }).format(new Date(2000, 0, 1, hour, minute));

// Decorative mock-up of "Scroll event list": a small day view that scrolls
// itself to the current time, like the real event list does when opened.
// `enabled` mirrors the toggle above it — off, the list stays at the top.
const ScrollPreview = ({ enabled }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [timeFormat, setTimeFormat] = useState(getStoredTimeFormat);
  const y = useMotionValue(0);
  // The fake scrollbar thumb rides the same value, so it can't drift from
  // the content.
  const thumbTop = useTransform(y, [0, -SCROLL_MAX], [4, 90]);
  const animationRef = useRef(null);

  useEffect(() => {
    const onChange = (e) => setTimeFormat(e.detail === "24" ? "24" : "12");
    window.addEventListener(TIME_FORMAT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(TIME_FORMAT_CHANGE_EVENT, onChange);
  }, []);

  const play = useCallback(() => {
    animationRef.current?.stop();
    y.set(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      y.set(-SCROLL_END);
      return;
    }
    animationRef.current = animate(y, -SCROLL_END, {
      delay: 0.35,
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
    });
  }, [y]);

  useEffect(() => {
    if (enabled) {
      play();
    } else {
      animationRef.current?.stop();
      y.set(0);
    }
    return () => animationRef.current?.stop();
  }, [enabled, play, y]);

  const nowMinute = new Date().getMinutes();

  return (
    <div className="space-y-3">
      <div
        aria-hidden="true"
        style={{ height: BOX_HEIGHT }}
        className="relative overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-slate-700 dark:bg-slate-900/60"
      >
        <motion.div style={{ y }} className="space-y-2 p-2 pr-4">
          {ROWS.map((row, index) =>
            row.now ? (
              <div key="now" className="flex h-5 items-center gap-3">
                <span className="w-[52px] shrink-0 text-right text-[11px] font-semibold text-gray-900 dark:text-slate-50">
                  {formatTime(NOW_HOUR, 0, timeFormat)}
                </span>
                <div className="flex flex-1 items-center">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" />
                  <span className="h-px flex-1 bg-gradient-to-r from-rose-500 to-rose-500/10" />
                  <span className="pl-2 text-[11px] font-medium text-rose-500">
                    {t("now")} • {formatTime(NOW_HOUR, nowMinute, timeFormat)}
                  </span>
                </div>
              </div>
            ) : (
              <div key={index} className="flex h-9 items-center gap-3">
                <span className="w-[52px] shrink-0 text-right text-[11px] text-gray-500 dark:text-slate-400">
                  {formatTime(row.hour, 0, timeFormat)}
                </span>
                {row.title ? (
                  <div
                    className={`flex h-full flex-1 items-center rounded-md border-l-[3px] bg-white px-2.5 text-xs text-gray-800 dark:bg-slate-800 dark:text-slate-200 ${row.color}`}
                  >
                    {t(row.title)}
                  </div>
                ) : (
                  <div className="h-full flex-1 rounded-md bg-gray-100 dark:bg-slate-800/60" />
                )}
              </div>
            ),
          )}
        </motion.div>

        <motion.div
          style={{ top: thumbTop }}
          className="absolute right-1 h-16 w-1 rounded-full bg-gray-300 dark:bg-slate-600"
        />
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={play}
          disabled={!enabled}
          className={`flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-1.5 text-xs dark:border-slate-600 ${accent.text} ${accent.focus} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <RefreshIcon width={14} height={14} />
          {t("replayAnimation")}
        </button>
      </div>
    </div>
  );
};

export default ScrollPreview;
