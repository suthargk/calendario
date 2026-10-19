import { useEffect, useRef, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import CheckedIcon from "../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../assets/icons/CopyIcon";
import GoogleMeetIcon from "../../../assets/icons/GoogleMeetIcon";
import TeamsIcon from "../../../assets/icons/TeamsIcon";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";
import ZoomOriginalIcon from "../../../assets/icons/ZoomOriginalIcon";
import { useTranslation } from "../../../i18n";
import { getMeetingProviderLabel } from "../../CalendarEvents/CalendarTabSection/CalendarEventCard/EventCardDetail/parts/EventCardMeetingLink";
import useAccentClasses from "../useAccentClasses";
import { CARD } from "./detailUi";

const PROVIDER_ICONS = {
  "Google Meet": GoogleMeetIcon,
  "Microsoft Teams": TeamsIcon,
  Zoom: ZoomOriginalIcon,
};

// The video call: which service, its link (copyable), the button to join,
// and the dial-in when the provider offers one.
const MeetingCard = ({ hangoutLink, conferenceData, provider }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [isCopied, setIsCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(copiedTimeoutRef.current), []);

  const providerLabel = getMeetingProviderLabel(hangoutLink, provider);
  const ProviderIcon = PROVIDER_ICONS[providerLabel] || GoogleMeetIcon;
  const linkLabel =
    conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.label ||
    hangoutLink.replace(/^https?:\/\//, "");
  const phone = conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "phone",
  );

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hangoutLink);
    setIsCopied(true);
    clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setIsCopied(false), 1500);
  };

  return (
    <div className={CARD}>
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span aria-hidden="true" className="flex h-9 w-6 shrink-0 items-center justify-center">
          <ProviderIcon width={24} height={24} className="shrink-0" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-gray-900 dark:text-slate-50">
            {providerLabel}
          </span>
          <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
            {linkLabel}
          </span>
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={isCopied ? t("linkCopied") : t("copyLink")}
          title={isCopied ? t("linkCopied") : t("copyLink")}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${accent.focus} ${
            isCopied
              ? "bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isCopied ? "copied" : "copy"}
              initial={{ scale: 0.4, opacity: 0, rotate: isCopied ? -45 : 0 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex"
            >
              {isCopied ? <CheckedIcon width={13} height={13} /> : <CopyIcon width={13} height={13} />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>

      <div className="px-3 pb-3">
        <a
          href={hangoutLink}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`flex h-8 w-full items-center justify-center gap-2 rounded-lg text-[13px] font-semibold transition hover:brightness-110 active:scale-[0.98] ${accent.solid} ${accent.focus}`}
        >
          <VideoCameraOutlineIcon width={15} height={15} />
          {t("joinMeeting")}
        </a>
      </div>

      {phone && (
        <div className="border-t border-gray-200 px-3 py-2 text-[11px] text-gray-500 dark:border-slate-700 dark:text-slate-400">
          <span className="font-medium text-gray-700 dark:text-slate-300">{t("joinByPhone")}</span>
          {" · "}
          {phone.label}
          {phone.pin ? ` · PIN ${phone.pin}` : ""}
        </div>
      )}
    </div>
  );
};

export default MeetingCard;
