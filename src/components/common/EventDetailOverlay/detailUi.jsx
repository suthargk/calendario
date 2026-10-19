// The detail page borrows the create-event sheet's look (see
// CreateEvent/parts/ui.jsx): a plain page of thin-outlined cards, hairline
// dividers between rows, 13px text with an 11px gray line beneath, and gray
// outline glyphs — so reading an event and editing it feel like one place.

export const CARD =
  "overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";

// A card of rows separated by hairlines.
export const DetailGroup = ({ children }) => (
  <div className={`${CARD} divide-y divide-gray-200 dark:divide-slate-700`}>
    {children}
  </div>
);

// A titled block below the summary cards ("Guests", "Description", ...).
export const DetailSection = ({ title, count, action, children }) => (
  <section>
    <div className="flex items-center gap-1.5 pb-1.5">
      <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-50">
        {title}
      </h2>
      {count != null && (
        <span className="rounded-full bg-gray-100 px-1.5 text-[11px] font-medium tabular-nums text-gray-500 dark:bg-slate-700 dark:text-slate-400">
          {count}
        </span>
      )}
      {action && <span className="ml-auto">{action}</span>}
    </div>
    {children}
  </section>
);

// One fact: a gray glyph (or `leading`), the value, and a quieter line
// beneath it. `href` turns the whole row into a link.
export const DetailRow = ({
  icon,
  leading,
  title,
  subtitle,
  trailing,
  href,
  onClick,
  wrapTitle = false,
}) => {
  const body = (
    <>
      {leading || (
        <span
          aria-hidden="true"
          className="flex h-[18px] w-4 shrink-0 items-center justify-center text-gray-500 dark:text-slate-400"
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={`block text-[13px] text-gray-900 dark:text-slate-50 ${
            wrapTitle ? "break-words [overflow-wrap:anywhere]" : "truncate"
          }`}
        >
          {title}
        </span>
        {subtitle && (
          <span className="mt-0.5 block truncate text-[11px] text-gray-500 dark:text-slate-400">
            {subtitle}
          </span>
        )}
      </span>
      {trailing}
    </>
  );

  const className = "flex w-full items-start gap-3 px-3 py-2.5 text-left";
  const interactive =
    "transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] dark:hover:bg-slate-700/50";

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={`${className} ${interactive}`}
      >
        {body}
      </a>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${className} ${interactive}`}>
        {body}
      </button>
    );
  }

  return <div className={className}>{body}</div>;
};

// A small rounded label ("Confirmed", "Starts in 2h").
export const Pill = ({ className, children }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${className}`}
  >
    {children}
  </span>
);
