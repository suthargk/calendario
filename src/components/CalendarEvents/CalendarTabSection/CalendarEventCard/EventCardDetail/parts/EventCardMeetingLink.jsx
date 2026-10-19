import { useEffect, useRef, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import CheckedIcon from "../../../../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../../../../assets/icons/CopyIcon";
import MeetingLinkIcon from "../../../../../../assets/icons/MeetingLinkIcon";
import EventCardDetailItem from "../EventCardDetailItem";

// A meeting link's actual provider isn't always the same as the calendar it
// lives on — a Google Meet invite can reach an Outlook mailbox and a Teams
// invite can reach Google Calendar, with neither API exposing a structured
// field for that foreign link — so it's identified from the URL itself
// rather than assumed from `event.provider`.
export const getMeetingProviderLabel = (hangoutLink, provider) =>
  hangoutLink?.includes("meet.google.com")
    ? "Google Meet"
    : hangoutLink?.includes("teams.microsoft.com") || hangoutLink?.includes("teams.live.com")
      ? "Microsoft Teams"
      : hangoutLink?.includes("zoom.us") || provider === "zoom"
        ? "Zoom"
        : provider === "outlook"
          ? "Microsoft Teams"
          : "Google Meet";

const EventCardMeetingLink = ({ hangoutLink, conferenceData, provider }) => {
  const [isMeetingLinkCopied, setIsMeetingLinkCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);
  const meetingLinkRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  if (!hangoutLink) return null;

  const meetingProviderLabel = getMeetingProviderLabel(hangoutLink, provider);
  // `conferenceData.entryPoints` only ever exists for a calendar's own
  // native conferencing (Google's Meet integration) — any link recovered
  // from foreign/forwarded invite text has no such entry, so fall back to
  // the raw URL.
  const meetingLinkLabel = conferenceData?.entryPoints?.[0]?.label || hangoutLink;

  const handleMeetingLinkClipboard = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(meetingLinkRef.current.textContent);

    setIsMeetingLinkCopied(true);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(
      () => setIsMeetingLinkCopied(false),
      1500,
    );
  };

  return (
    <EventCardDetailItem
      icon={
        <MeetingLinkIcon
          width={14}
          height={14}
          className="text-gray-600 dark:text-slate-50"
        />
      }
    >
      <p className="min-w-0 text-sm space-y-1 grow dark:text-slate-50">
        <span>{meetingProviderLabel}</span>

        <p className="relative text-sm text-gray-600 opacity-85 dark:opacity-100 dark:text-slate-400">
          <span ref={meetingLinkRef} className="block truncate pr-6">
            {meetingLinkLabel}
          </span>
          <button
            className={`absolute -top-1 -right-2 p-2 rounded-full dark:hover:bg-slate-600 dark:hover:text-slate-200 text-gray-600 dark:text-slate-400 transition-colors duration-200 ${
              isMeetingLinkCopied
                ? "text-green-600 dark:text-green-400"
                : "hover:bg-gray-100"
            }`}
            onClick={handleMeetingLinkClipboard}
          >
            <AnimatePresence mode="wait" initial={false}>
              {isMeetingLinkCopied ? (
                <motion.span
                  key="copied"
                  initial={{ scale: 0.4, opacity: 0, rotate: -45 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="flex"
                >
                  <CheckedIcon height={14} width={14} />
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="flex"
                >
                  <CopyIcon height={14} width={14} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </p>
      </p>
    </EventCardDetailItem>
  );
};

export default EventCardMeetingLink;
