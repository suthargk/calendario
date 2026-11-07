import { useEffect, useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useCreateEvent } from "../CreateEventContext";
import { formatMinutesAsTime } from "../formatters";
import { pad, toParts, toTime } from "../timeParts";
import AnchoredPopover from "../../common/AnchoredPopover";
import { getFieldClass, RowIcon } from "./ui";
import useAccentClasses from "../../common/useAccentClasses";

const SEGMENT =
  "w-[2ch] cursor-default bg-transparent tabular-nums text-gray-900 caret-transparent outline-none dark:text-slate-50";

// One typed segment (hour or minute). Follows the value when it changes from
// elsewhere but lets the user type freely in between — "1" on the way to
// "12" — and hands focus onward once no further digit could be valid.
const Segment = ({ value, min, max, label, align, onCommit, onComplete, inputRef }) => {
  const [text, setText] = useState(pad(value));
  useEffect(() => setText(pad(value)), [value]);

  const step = (delta) => {
    const span = max - min + 1;
    onCommit(((value - min + delta + span) % span) + min);
  };

  return (
    <input
      ref={inputRef}
      inputMode="numeric"
      value={text}
      aria-label={label}
      // Both digits are selected on focus and on every click (a mouse-up
      // right after focusing would otherwise drop the selection), so typing
      // replaces the whole segment. The caret is hidden and the pointer stays
      // an arrow: this reads as a stepper, not a text box.
      onFocus={(e) => e.target.select()}
      onClick={(e) => e.target.select()}
      onBlur={() => setText(pad(value))}
      onChange={(e) => {
        let digits = e.target.value.replace(/\D/g, "").slice(-2);
        // Typing into a segment that already holds "01" gives "019" (or
        // "091", depending on where the caret landed); if the digits aren't
        // a valid value, the digit just typed starts over.
        if (digits.length === 2 && (Number(digits) < min || Number(digits) > max)) {
          const typed = e.nativeEvent.data;
          digits = /^\d$/.test(typed ?? "") ? typed : digits.slice(-1);
        }
        setText(digits);
        if (!digits) return;

        const parsed = Number(digits);
        if (parsed >= min && parsed <= max) onCommit(parsed);
        if (digits.length === 2 || parsed * 10 > max) onComplete?.();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          step(e.key === "ArrowUp" ? 1 : -1);
        } else if (e.key === ":" && onComplete) {
          e.preventDefault();
          onComplete();
        }
      }}
      className={`${SEGMENT} ${align}`}
    />
  );
};

const STEP_MINUTES = 30;

// Half-hour choices for the chevron's list; a typed time that falls between
// them is slotted in so the current value is always there to see.
const getTimeOptions = (currentMinutes) => {
  const options = Array.from(
    { length: (24 * 60) / STEP_MINUTES },
    (_, index) => index * STEP_MINUTES,
  );
  if (!options.includes(currentMinutes)) {
    options.push(currentMinutes);
    options.sort((a, b) => a - b);
  }
  return options;
};

const TimeOptionsPopover = ({ anchorRef, value, label, language, timeFormat, onSelect, onClose }) => {
  const accent = useAccentClasses();
  const listRef = useRef(null);
  const selectedRef = useRef(null);
  const [hours, minutes] = value.split(":").map(Number);
  const current = hours * 60 + minutes;

  // Open with the current time centred instead of at midnight.
  useEffect(() => {
    const list = listRef.current;
    const selected = selectedRef.current;
    if (list && selected) {
      list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
    }
  }, []);

  return (
    <AnchoredPopover
      anchorRef={anchorRef}
      label={label}
      onClose={onClose}
      width={anchorRef.current?.offsetWidth}
    >
      <ul ref={listRef} className="relative max-h-56 space-y-0.5 overflow-y-auto">
        {getTimeOptions(current).map((minutesOfDay) => {
          const isSelected = minutesOfDay === current;
          return (
            <li key={minutesOfDay}>
              <button
                ref={isSelected ? selectedRef : undefined}
                type="button"
                aria-current={isSelected || undefined}
                onClick={() => onSelect(`${pad(Math.floor(minutesOfDay / 60))}:${pad(minutesOfDay % 60)}`)}
                className={`w-full rounded-md px-2.5 py-1.5 text-left text-[13px] tabular-nums ${accent.focus} ${
                  isSelected
                    ? `${accent.tint} ${accent.text} font-semibold`
                    : "text-gray-900 hover:bg-gray-100 dark:text-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                {formatMinutesAsTime(minutesOfDay, language, timeFormat)}
              </button>
            </li>
          );
        })}
      </ul>
    </AnchoredPopover>
  );
};

// The time value as a typed field: clock glyph, hour : minute, and an AM/PM
// toggle in 12-hour mode. Type digits, use the arrow keys to step, or click
// AM/PM to flip it; the chevron, or any empty part of the field, drops a list
// of half-hour times for a quick pick. Edits apply straight to the form (moving the start carries the end
// along, like every other start change).
//
// Pass `value` ("HH:mm") and `onChange` to use it for anything else (a task
// reminder's time); otherwise it edits the event form's start or end.
const TimeField = ({ field, ariaLabel, compact = false, value, onChange }) => {
  const accent = useAccentClasses();
  const { form, dispatch, setField, timeFormat, language, t } = useCreateEvent();
  const is24Hour = timeFormat === "24";
  const isStart = field === "start";
  const isControlled = value !== undefined;
  const currentTime = isControlled ? value : isStart ? form.startTime : form.endTime;
  const parts = toParts(currentTime, is24Hour);
  const [isFocused, setIsFocused] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const anchorRef = useRef(null);
  const hourRef = useRef(null);
  const minuteRef = useRef(null);
  const periodRef = useRef(null);

  const setTime = (time) => {
    if (isControlled) onChange(time);
    else if (isStart) dispatch({ type: "setStart", patch: { startTime: time } });
    else setField({ endTime: time });
  };
  const update = (patch) => setTime(toTime({ ...parts, ...patch }, is24Hour));

  return (
    <div ref={anchorRef}>
    <div
      role="group"
      aria-label={ariaLabel}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsFocused(false);
      }}
      // The digits and AM/PM are typed into; anywhere else on the field —
      // the glyph, the empty space — drops the list of times.
      onClick={(e) => {
        if (!e.target.closest("input, button")) setIsListOpen((open) => !open);
      }}
      className={`${getFieldClass(compact)} cursor-default ${
        isFocused
          ? `${accent.tint} ${accent.border}`
          : "border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-800"
      }`}
    >
      <RowIcon>
        <TimeClockOutlinedIcon width={15} height={15} />
      </RowIcon>
      <span className="flex items-center">
        <Segment
          value={parts.hour}
          min={is24Hour ? 0 : 1}
          max={is24Hour ? 23 : 12}
          label={`${ariaLabel} ${t("hour")}`}
          inputRef={hourRef}
          align="text-right"
          onCommit={(hour) => update({ hour })}
          onComplete={() => minuteRef.current?.focus()}
        />
        <span className="text-gray-500 dark:text-slate-400">:</span>
        <Segment
          value={parts.minute}
          min={0}
          max={59}
          label={`${ariaLabel} ${t("minute")}`}
          inputRef={minuteRef}
          align="text-left"
          onCommit={(minute) => update({ minute })}
          onComplete={is24Hour ? undefined : () => periodRef.current?.focus()}
        />
        {!is24Hour && (
          <button
            ref={periodRef}
            type="button"
            aria-label={`${ariaLabel} ${t("amPm")}`}
            onClick={() => update({ period: parts.period === "AM" ? "PM" : "AM" })}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                update({ period: parts.period === "AM" ? "PM" : "AM" });
              } else if (e.key.toLowerCase() === "a") update({ period: "AM" });
              else if (e.key.toLowerCase() === "p") update({ period: "PM" });
            }}
            className={`ml-1 cursor-default rounded px-0.5 tabular-nums text-gray-900 hover:bg-black/5 dark:text-slate-50 dark:hover:bg-white/10 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
          >
            {parts.period}
          </button>
        )}
      </span>
      <button
        type="button"
        aria-label={`${ariaLabel} ${t("chooseTime")}`}
        aria-expanded={isListOpen}
        onClick={() => setIsListOpen((open) => !open)}
        className={`${compact ? "-mr-1.5 w-5" : "-mr-1 w-6"} ml-auto flex h-6 shrink-0 cursor-default items-center justify-center rounded-md text-gray-400 dark:text-slate-500 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
      >
        <DownChevronIcon width={14} height={14} />
      </button>
    </div>
      <AnimatePresence>
        {isListOpen && (
          <TimeOptionsPopover
            anchorRef={anchorRef}
            value={currentTime}
            label={ariaLabel}
            language={language}
            timeFormat={timeFormat}
            onSelect={(time) => {
              setTime(time);
              setIsListOpen(false);
            }}
            onClose={() => setIsListOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default TimeField;
