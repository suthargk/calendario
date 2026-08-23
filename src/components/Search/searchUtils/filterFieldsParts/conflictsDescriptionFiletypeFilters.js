import dayjs from "dayjs";

import { getEventEnd, getEventStart, stripHtml } from "../eventHelpers";
import { isAllDayEvent } from "./timeAndDurationFilters";

// `conflicts:true` — unlike every other operator, this can't be a per-event
// test: "does this overlap with something else?" needs the *other* events
// to check against, so it's handled as a pre-filter over the whole
// candidate array (see wantsConflictsOnly in searchExecution's searchEvents)
// rather than a field buildChipPredicate recognizes. All-day events are
// excluded from both sides of the comparison — a banner spanning the whole
// day isn't a scheduling clash the way two timed meetings overlapping is.
// Sorted by start time first so the inner loop can stop as soon as it
// reaches an event starting after the current one ends, instead of an
// O(n^2) scan of every pair — with a plain-chip broad-fetch candidate set
// potentially running to hundreds of events, that difference matters.
export const findConflictingEventKeys = (events) => {
  const timed = events
    .filter((event) => !isAllDayEvent(event) && event.status !== "cancelled")
    .map((event) => ({
      key: `${event.id}-${event.calendarId || "primary"}`,
      start: dayjs(getEventStart(event)).valueOf(),
      end: dayjs(getEventEnd(event)).valueOf(),
    }))
    .sort((a, b) => a.start - b.start);

  const conflicting = new Set();
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length && timed[j].start < timed[i].end; j++) {
      conflicting.add(timed[i].key);
      conflicting.add(timed[j].key);
    }
  }
  return conflicting;
};

// `description:` operator values — whether the event has a non-empty
// description/agenda, stripped of HTML markup first so a description that's
// just empty tags (e.g. "<p></p>", which some clients write for a
// technically-non-empty-but-visually-blank body) doesn't count as content.
const hasDescription = (event) => Boolean(stripHtml(event.description || "").trim());

export const DESCRIPTION_TESTS = {
  yes: hasDescription,
  no: (event) => !hasDescription(event),
};

export const DESCRIPTION_FILTER_OPTIONS = [
  { id: "yes", labelKey: "descriptionYes" },
  { id: "no", labelKey: "descriptionNo" },
];

// `filetype:` operator values — Google-only in practice: Google inlines
// each attachment's `mimeType` on the event itself, but Graph only ever
// exposes a bare `hasAttachments` boolean on an Outlook event (the actual
// attachment list, with any type info, is a separate per-event request —
// see the comment on normalizeOutlookAttachment in outlookAttachments.js) —
// too expensive to fetch per candidate during a search. An Outlook event
// with attachments just won't match any of these buckets, a known, honest
// limitation rather than a bug.
const FILETYPE_MIME_PATTERNS = {
  docs: /google-apps\.document|wordprocessingml|msword/i,
  slides: /google-apps\.presentation|presentationml|ms-powerpoint/i,
  pdf: /pdf/i,
};

export const FILETYPE_TESTS = Object.fromEntries(
  Object.entries(FILETYPE_MIME_PATTERNS).map(([id, pattern]) => [
    id,
    (event) => (event.attachments || []).some((attachment) => pattern.test(attachment.mimeType || "")),
  ])
);

export const FILETYPE_FILTER_OPTIONS = [
  { id: "docs", labelKey: "filetypeDocs" },
  { id: "slides", labelKey: "filetypeSlides" },
  { id: "pdf", labelKey: "filetypePdf" },
];
