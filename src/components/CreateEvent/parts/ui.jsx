import BackButton from "../../common/BackButton";
import CloseIcon from "../../../assets/icons/CloseIcon";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import useAccentClasses from "./useAccentClasses";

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

export const IosSwitch = ({ checked, onChange, label }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus} ${
        checked ? accent.fill : "bg-gray-300 dark:bg-slate-600"
      }`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? "translate-x-[14px]" : "translate-x-0"
        }`}
      />
    </button>
  );
};

export const ToggleRow = ({ icon, iconTone, label, checked, onChange, boxed = false }) => (
  <div className={`${rowClass} ${boxed ? BOX : ""}`}>
    {icon && <RowIcon tone={iconTone}>{icon}</RowIcon>}
    <span className="min-w-0 flex-1 truncate text-gray-900 dark:text-slate-50">
      {label}
    </span>
    <IosSwitch checked={checked} onChange={onChange} label={label} />
  </div>
);

// A bordered field-looking button for a date or time value, with the glyph
// that says which it is.
export const ValueChip = ({
  children,
  onClick,
  icon,
  active = false,
  ariaLabel,
  className = "",
}) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[12px] tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${className} ${
        active
          ? `${accent.tint} ${accent.border}`
          : "border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
      } text-gray-900 dark:text-slate-50`}
    >
      {icon && (
        <span className="text-gray-500 dark:text-slate-400" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="truncate">{children}</span>
    </button>
  );
};

// The look of a full-width form field: a bordered box with a leading glyph.
// Shared by FieldButton and the typed time field so a Start/End pair reads
// as one set.
export const FIELD_BASE =
  "flex h-8 w-full items-center gap-2 rounded-lg border px-2.5 text-[13px] text-gray-900 transition-colors dark:text-slate-50";

// A field that opens something (a calendar, a list): glyph, value, chevron.
export const FieldButton = ({
  icon,
  children,
  onClick,
  active = false,
  ariaLabel,
  chevron = "down",
}) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`${FIELD_BASE} text-left tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
        active
          ? `${accent.tint} ${accent.border}`
          : "border-gray-200 bg-white hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
      }`}
    >
      <RowIcon>{icon}</RowIcon>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {/* The same glyph either way, turned, so both read at one size. */}
      <DownChevronIcon
        width={14}
        height={14}
        className={`shrink-0 text-gray-400 dark:text-slate-500 ${chevron === "right" ? "-rotate-90" : ""}`}
      />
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
      className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 enabled:hover:brightness-110 enabled:active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.solid} ${accent.focus}`}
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

// Two-or-more option pill group: a gray track with the chosen option lifted
// on a white pill (Event | Task, Single | Range, AM | PM, ...).
export const Segmented = ({ options, value, onChange, label, size = "md" }) => {
  const accent = useAccentClasses();

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-lg bg-gray-100 p-[2px] dark:bg-slate-700"
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={`min-w-0 flex-1 truncate rounded-md px-2 text-[12px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${accent.focus} ${
              size === "sm" ? "py-1" : "py-1.5"
            } ${
              isSelected
                ? "bg-white text-gray-900 shadow-sm dark:bg-slate-500 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};

// AM | PM: the chosen half is filled with the accent color.
export const PeriodToggle = ({ value, onChange, label }) => {
  const accent = useAccentClasses();

  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {["AM", "PM"].map((period) => (
        <button
          key={period}
          type="button"
          role="radio"
          aria-checked={value === period}
          onClick={() => onChange(period)}
          className={`h-8 w-11 rounded-lg text-[12px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
            value === period
              ? accent.solid
              : "bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600"
          }`}
        >
          {period}
        </button>
      ))}
    </div>
  );
};

export const NumberField = ({ value, onChange, min = 1, max, label }) => {
  const accent = useAccentClasses();

  return (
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
      className={`h-8 w-14 rounded-lg border border-gray-200 bg-white text-center text-[13px] font-medium tabular-nums text-gray-900 outline-0 [appearance:textfield] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${accent.focus}`}
    />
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

// A radio-style row whose label is the button, leaving room for controls
// beside it (a date chip, a number field) that can't nest inside one.
export const ChoiceRow = ({ label, selected, onSelect, children }) => {
  const accent = useAccentClasses();

  return (
    <div className={`${rowClass} gap-2`}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={`min-w-0 flex-1 self-stretch truncate text-left text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-slate-50 ${accent.focus}`}
      >
        {label}
      </button>
      {children}
      <span className="w-4 shrink-0">{selected && <Checkmark />}</span>
    </div>
  );
};

// Card-style radio option (calendar picker): outlined box, radio dot, and an
// accent wash when chosen.
export const RadioCard = ({ selected, onSelect, leading, title, subtitle, trailing }) => {
  const accent = useAccentClasses();

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus} ${
        selected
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
