import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { animate, AnimatePresence, motion, useMotionValue } from "framer-motion";

import AnchoredPopover from "../../common/AnchoredPopover";
import BackButton from "../../common/BackButton";
import CloseIcon from "../../../assets/icons/CloseIcon";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import useAccentClasses from "../../common/useAccentClasses";

// The visual vocabulary of the create-event sheet: a flat white sheet of
// thin-outlined boxes (one per field, or one card with hairline dividers for
// lists), compact 13px text, gray outline glyphs, and an accent-filled
// primary action.

const BOX =
  "rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]";

// A card of borderless rows separated by hairlines — for lists (time zones,
// repeat rules, reminders).
export const Group = ({ children, className = "" }) => (
  <div
    className={`overflow-hidden ${BOX} divide-y divide-gray-200 dark:divide-slate-700 ${className}`}
  >
    {children}
  </div>
);

// Separate boxed rows with a small gap between them (the main form).
export const Stack = ({ children, className = "" }) => (
  <div className={`space-y-1.5 ${className}`}>{children}</div>
);

export const SectionLabel = ({ children }) => (
  <h3 className="pb-1.5 text-[12px] font-semibold text-gray-700 dark:text-slate-300">
    {children}
  </h3>
);

export const FooterNote = ({ children }) => (
  <p className="pt-1.5 text-[11px] text-gray-500 dark:text-slate-400">
    {children}
  </p>
);

export const Checkmark = () => {
  const accent = useAccentClasses();
  return (
    <span className={`shrink-0 ${accent.text}`} aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <path
          d="M3 8.5l3.2 3.2L13 4.8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};

const rowClass =
  "flex w-full min-h-[36px] items-center gap-2.5 px-3 py-1.5 text-left text-[13px]";

// `tone="accent"` colors the glyph (the Google Meet camera); the default is
// the quiet gray every other field icon uses.
export const RowIcon = ({ children, tone = "gray" }) => {
  const accent = useAccentClasses();
  return (
    <span
      aria-hidden="true"
      className={`flex h-4 w-4 shrink-0 items-center justify-center ${
        tone === "accent"
          ? accent.text
          : "text-gray-500 dark:text-slate-400"
      }`}
    >
      {children}
    </span>
  );
};

export const Row = ({
  icon,
  iconTone,
  leading,
  label,
  value,
  onClick,
  trailing,
  chevron = "right",
  selected = false,
  highlighted = false,
  boxed = false,
  subtitle,
  disabled = false,
  wrapLabel = false,
}) => {
  const accent = useAccentClasses();
  const Chevron = chevron === "down" ? DownChevronIcon : NextChevron;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={selected || undefined}
      className={`${rowClass} transition-colors ${FOCUS} ${accent.focus} ${
        boxed
          ? `${highlighted ? `${accent.tint} ${accent.border} border` : BOX} rounded-lg`
          : selected
            ? `${accent.tint} rounded-lg`
            : ""
      } ${disabled ? "cursor-default" : "hover:bg-gray-50 dark:hover:bg-slate-700/50"}`}
    >
      {leading || (icon && <RowIcon tone={iconTone}>{icon}</RowIcon>)}
      <span className="min-w-0 flex-1">
        <span className={`block text-gray-900 dark:text-slate-50 ${wrapLabel ? "" : "truncate"}`}>
          {label}
        </span>
        {subtitle && (
          <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
            {subtitle}
          </span>
        )}
      </span>
      {value && (
        <span className="max-w-[55%] truncate text-gray-500 dark:text-slate-400">
          {value}
        </span>
      )}
      {trailing}
      {selected && !boxed && <Checkmark />}
      {chevron && !(selected && !boxed) && (
        <Chevron
          width={chevron === "down" ? 14 : 6}
          height={chevron === "down" ? 14 : 10}
          className="shrink-0 text-gray-400 dark:text-slate-500"
        />
      )}
    </button>
  );
};

export const IosSwitch = ({ checked, onChange, label, disabled = false }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus} ${
        disabled ? "cursor-not-allowed opacity-50" : ""
      } ${checked ? accent.fill : "bg-gray-300 dark:bg-slate-600"}`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? "translate-x-[14px]" : "translate-x-0"
        }`}
      />
    </button>
  );
};

// The look of a full-width form field: a bordered box with a leading glyph.
// Shared by FieldButton and the typed time field so a Start/End pair reads
// as one set; `compact` tightens the padding for fields set side by side.
export const getFieldClass = (compact = false) =>
  `flex h-8 w-full items-center rounded-lg border text-[13px] text-gray-900 transition-colors dark:text-slate-50 ${
    compact ? "gap-1 px-2" : "gap-2 px-2.5"
  }`;

// A field that opens something (a calendar, a list): glyph, value, chevron.
export const FieldButton = ({
  icon,
  children,
  onClick,
  active = false,
  ariaLabel,
  chevron = "down",
  compact = false,
  disabled = false,
}) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`${getFieldClass(compact)} text-left tabular-nums disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
        active
          ? `${accent.tint} ${accent.border}`
          : "border-gray-200 bg-white enabled:hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:enabled:hover:bg-slate-700"
      }`}
    >
      <RowIcon>{icon}</RowIcon>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {/* The same glyph either way, turned, so both read at one size. */}
      {chevron && (
        <DownChevronIcon
          width={14}
          height={14}
          className={`shrink-0 text-gray-400 dark:text-slate-500 ${chevron === "right" ? "-rotate-90" : ""}`}
        />
      )}
    </button>
  );
};

// A small accent-colored text button with a leading glyph ("Find a time",
// "Add another notification").
export const LinkButton = ({ icon, children, onClick, onMouseDown, disabled = false }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseDown={onMouseDown}
      disabled={disabled}
      className={`flex items-center gap-1.5 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.text} ${accent.focus}`}
    >
      {icon}
      {children}
    </button>
  );
};

const roundButton =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600";

export const CloseButton = ({ onClick, label }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${roundButton} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus}`}
    >
      <CloseIcon width={15} height={15} />
    </button>
  );
};

export const RadioDot = ({ selected }) => {
  const accent = useAccentClasses();

  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
        selected ? `${accent.border} ${accent.fill}` : "border-gray-300 dark:border-slate-500"
      }`}
    >
      {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
    </span>
  );
};

// One choice in a list of options: glyph, title with a sentence under it, and
// a radio dot. The chosen row gets an accent wash; `divider` draws a hairline
// above the row (the list leaves it off next to the chosen one).
export const OptionRow = ({ icon, title, subtitle, selected, onSelect, divider = false }) => {
  const accent = useAccentClasses();

  return (
    <div className={divider ? "border-t border-gray-100 dark:border-slate-800" : ""}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus} ${
          selected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800/60"
        }`}
      >
        <span
          aria-hidden="true"
          className={`flex h-5 w-5 shrink-0 items-center justify-center ${
            selected ? accent.text : "text-gray-500 dark:text-slate-400"
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-gray-900 dark:text-slate-50">
            {title}
          </span>
          {subtitle && (
            <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
              {subtitle}
            </span>
          )}
        </span>
        <RadioDot selected={selected} />
      </button>
    </div>
  );
};

// Title on the left with a round close button on the right. With `onBack`
// it becomes the centered variant: back chevron, title, close.
export const SheetHeader = ({
  title,
  subtitle,
  onBack,
  onClose,
  closeLabel,
}) => {
  const accent = useAccentClasses();

  if (onBack) {
    return (
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3.5 pb-2 pt-0.5">
        <BackButton onClick={onBack} className="-ml-2 self-start justify-self-start" />
        <div className="min-w-0 text-center">
          <h2 className="truncate text-[15px] font-semibold text-gray-900 dark:text-slate-50">
            {title}
          </h2>
          {subtitle && (
            <p className="truncate text-[11px] text-gray-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        {/* Empty cell keeping the title centred under the back button. */}
        <span aria-hidden="true" />
      </header>
    );
  }

  return (
    <header className="flex items-start justify-between gap-3 px-3.5 pb-2 pt-0.5">
      <div className="min-w-0">
        <h2 className="truncate text-[16px] font-semibold text-gray-900 dark:text-slate-50">
          {title}
        </h2>
        {subtitle && (
          <p className="truncate text-[11px] text-gray-500 dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>
      <CloseButton onClick={onClose} label={closeLabel} />
    </header>
  );
};

export const PrimaryButton = ({ children, onClick, disabled, type = "button" }) => {
  const accent = useAccentClasses();

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 enabled:hover:brightness-110 enabled:active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.solid} ${accent.focus}`}
    >
      {children}
    </button>
  );
};

export const SecondaryButton = ({ children, onClick }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-9 flex-1 items-center justify-center rounded-lg border border-gray-200 bg-white text-[13px] font-medium text-gray-900 transition hover:bg-gray-50 active:scale-[0.98] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus}`}
    >
      {children}
    </button>
  );
};

export const SheetFooter = ({ children }) => (
  <footer className="flex shrink-0 gap-2 px-3.5 pb-3.5 pt-2.5">{children}</footer>
);

export const SheetBody = ({ children, className = "" }) => (
  // tabIndex -1: opt out of Chrome's implicit Tab stop for scrollable
  // regions — see Setting/index.jsx's identical comment.
  <div
    className={`min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 pb-3 pt-1 ${className}`}
    tabIndex={-1}
  >
    {children}
  </div>
);

// A SheetBody for a sheet that hugs its content: it tracks its content's
// height and animates to it when that changes (a section appearing or going
// away), so the sheet glides instead of jumping. The sheet is a column with
// a max height, so a body taller than the room left still shrinks and
// scrolls. Clipped while moving, so a growing body doesn't flash a scrollbar.
export const AutoHeightSheetBody = ({ children }) => {
  const contentRef = useRef(null);
  const height = useMotionValue("auto");
  const [isAnimating, setIsAnimating] = useState(false);

  useLayoutEffect(() => {
    const content = contentRef.current;
    let animation = null;

    const measure = () => {
      const next = content.offsetHeight;
      if (next === height.get()) return;
      animation?.stop();
      // The first measurement just pins the natural height; later ones glide.
      if (height.get() === "auto") return height.set(next);
      setIsAnimating(true);
      animation = animate(height, next, {
        duration: 0.22,
        ease: "easeOut",
        onComplete: () => setIsAnimating(false),
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => {
      observer.disconnect();
      animation?.stop();
    };
  }, [height]);

  return (
    <motion.div
      style={{ height }}
      // tabIndex -1: same opt-out as SheetBody.
      tabIndex={-1}
      className={`min-h-0 shrink ${isAnimating ? "overflow-hidden" : "overflow-y-auto"}`}
    >
      <div ref={contentRef} className="space-y-3 px-3.5 pb-3 pt-1">
        {children}
      </div>
    </motion.div>
  );
};

const STEP_BUTTON =
  "flex h-full w-7 shrink-0 items-center justify-center text-gray-600 transition-colors enabled:hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-700";

// A number with − and + buttons around it. Typing still works; the value is
// pulled back to `min` when the field is left empty.
export const Stepper = ({
  value,
  onChange,
  min = 1,
  max,
  label,
  decreaseLabel,
  increaseLabel,
}) => {
  const accent = useAccentClasses();
  const current = Number(value) || 0;
  const clamp = (n) => Math.min(max ?? Infinity, Math.max(min, n));

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex h-8 shrink-0 items-stretch overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-800 focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 ${accent.focus}`}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={current <= min}
        onClick={() => onChange(clamp(current - 1))}
        className={STEP_BUTTON}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path d="M1.5 5h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? "" : Math.min(max ?? Infinity, Math.floor(Number(raw))));
        }}
        onBlur={() => {
          if (!(current >= min)) onChange(min);
        }}
        className="w-10 min-w-0 bg-transparent text-center text-[13px] font-medium tabular-nums text-gray-900 outline-none [appearance:textfield] dark:text-slate-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={current >= (max ?? Infinity)}
        onClick={() => onChange(clamp(current + 1))}
        className={STEP_BUTTON}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path
            d="M1.5 5h7M5 1.5v7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
};

// The list a SelectField opens: hangs from the field, the current choice
// carries a checkmark, and arrow keys move between the choices.
const SelectMenu = ({ anchorRef, width, label, value, options, onSelect, onClose }) => {
  const accent = useAccentClasses();
  const listRef = useRef(null);

  useEffect(() => {
    const selected = listRef.current?.querySelector('[aria-selected="true"]');
    (selected || listRef.current?.querySelector("button"))?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e) => {
    const steps = { ArrowDown: 1, ArrowUp: -1 };
    if (!steps[e.key]) return;
    e.preventDefault();
    const items = [...listRef.current.querySelectorAll("button")];
    const next = items.indexOf(document.activeElement) + steps[e.key];
    items[(next + items.length) % items.length].focus();
  };

  return (
    <AnchoredPopover anchorRef={anchorRef} label={label} width={width} onClose={onClose}>
      <ul
        ref={listRef}
        role="listbox"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="max-h-56 space-y-0.5 overflow-y-auto"
      >
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <li key={option.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(option.value)}
                className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] focus-visible:outline-none ${
                  isSelected
                    ? `${accent.tint} font-semibold text-gray-900 dark:text-slate-50`
                    : "text-gray-700 hover:bg-gray-50 focus-visible:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {isSelected && <Checkmark />}
              </button>
            </li>
          );
        })}
      </ul>
    </AnchoredPopover>
  );
};

// A dropdown dressed like the other fields. Its list is the app's own
// popover rather than the browser's, so it matches the sheet in both themes.
export const SelectField = ({ value, onChange, options, label }) => {
  const accent = useAccentClasses();
  const anchorRef = useRef(null);
  const buttonRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const current = options.find((option) => option.value === value);

  return (
    <div ref={anchorRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`flex h-8 w-full items-center rounded-lg border pl-2.5 pr-7 text-left text-[13px] text-gray-900 transition-colors dark:text-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
          isOpen
            ? `${accent.tint} ${accent.border}`
            : "border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
        }`}
      >
        <span className="min-w-0 truncate">{current?.label}</span>
      </button>
      <DownChevronIcon
        width={14}
        height={14}
        className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-transform dark:text-slate-500 ${
          isOpen ? "rotate-180" : ""
        }`}
      />
      <AnimatePresence>
        {isOpen && (
          <SelectMenu
            anchorRef={anchorRef}
            width={anchorRef.current?.offsetWidth}
            label={label}
            value={value}
            options={options}
            onSelect={(next) => {
              onChange(next);
              close();
              buttonRef.current?.focus();
            }}
            onClose={() => {
              close();
              buttonRef.current?.focus();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export const Badge = ({ children }) => {
  const accent = useAccentClasses();
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${accent.soft} ${accent.text}`}
    >
      {children}
    </span>
  );
};

// A radio row: dot, label, and — beside them — the controls that only apply
// while it's chosen (a date chip, a stepper). Those sit in a <fieldset> so
// they're genuinely disabled, and dimmed, until the row is selected.
export const ChoiceRow = ({ label, selected, onSelect, children }) => {
  const accent = useAccentClasses();

  return (
    <div className={`${rowClass} gap-2.5`}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={`flex min-w-0 flex-1 items-center gap-2.5 self-stretch text-left text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-slate-50 ${accent.focus}`}
      >
        <RadioDot selected={selected} />
        <span className="truncate">{label}</span>
      </button>
      {children && (
        <fieldset
          disabled={!selected}
          className={`m-0 flex min-w-0 items-center gap-2 border-0 p-0 transition-opacity ${
            selected ? "" : "opacity-45"
          }`}
        >
          {children}
        </fieldset>
      )}
    </div>
  );
};

// A full-row radio option (monthly/yearly pattern, missing-date behavior).
export const RadioRow = ({ label, selected, onSelect }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`${rowClass} gap-2.5 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] dark:hover:bg-slate-700/50 ${accent.focus}`}
    >
      <RadioDot selected={selected} />
      <span className="min-w-0 flex-1 text-gray-900 dark:text-slate-50">{label}</span>
    </button>
  );
};

// Card-style radio option (calendar picker): outlined box, radio dot, and an
// accent wash when chosen.
export const RadioCard = ({
  selected,
  onSelect,
  leading,
  title,
  subtitle,
  trailing,
  disabled = false,
}) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      disabled={disabled}
      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
        disabled
          ? "cursor-not-allowed border-gray-200 bg-white opacity-60 dark:border-slate-700 dark:bg-slate-800"
          : selected
            ? `${accent.tint} ${accent.border}`
            : "border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/50"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? accent.border : "border-gray-300 dark:border-slate-500"
        }`}
      >
        {selected && <span className={`h-2 w-2 rounded-full ${accent.fill}`} />}
      </span>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-gray-900 dark:text-slate-50">
          {title}
        </span>
        {subtitle && (
          <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
            {subtitle}
          </span>
        )}
      </span>
      {trailing}
    </button>
  );
};
