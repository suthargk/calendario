import DownChevronIcon from "../../../../../assets/icons/DownChevronIcon";
import { useTranslation } from "../../../../../i18n";

const EventCardRsvpPrompt = ({
  hasResponded,
  rsvpRowTheme,
  rsvpStatusLabel,
  rsvpStatusDescription,
  // Which account answers, when more than one connected account was invited.
  accountLabel,
  onOpen,
}) => {
  const { t } = useTranslation();

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${rsvpRowTheme.surface}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${rsvpRowTheme.badge}`}
        >
          <rsvpRowTheme.icon width={12} height={12} />
        </span>
        <span className="min-w-0">
          <span className={`block text-xs font-semibold ${rsvpRowTheme.text}`}>
            {hasResponded ? rsvpStatusLabel : t("respondToInvitation")}
          </span>
          <span className={`block truncate text-[10px] opacity-80 ${rsvpRowTheme.text}`}>
            {accountLabel ||
              (hasResponded
                ? rsvpStatusDescription
                : t("respondToInvitationDescription"))}
          </span>
        </span>
      </div>
      <span
        className={`shrink-0 inline-flex items-center gap-1 rounded-full border bg-white/60 px-2.5 py-1 text-xs font-medium dark:bg-slate-900/30 ${rsvpRowTheme.chipBorder} ${rsvpRowTheme.text}`}
      >
        {hasResponded ? t("edit") : t("rsvp")}
        <DownChevronIcon width={10} height={10} />
      </span>
    </button>
  );
};

export default EventCardRsvpPrompt;
