import React, { useContext, useMemo } from "react";

import { AccentColorContext } from "../../App";
import { textColor } from "../../color";
import { tokenizeQueryForHighlight } from "./searchUtils";

// Colors a saved recent search's operator syntax the same field-muted/
// value-accented split as the live search input's overlay (see
// highlightSegments in SearchPage) — this is real, visible text rather than
// a mirror layered over an invisible input, so none of that overlay's
// scroll-offset or exact-font-matching plumbing is needed here. Shared
// between SearchPage's own recent-searches list and CalendarSearchBar's
// quick-access dropdown so both render a recent query identically.
const HighlightedQueryText = ({ query }) => {
  const { accentColor } = useContext(AccentColorContext);
  const segments = useMemo(() => tokenizeQueryForHighlight(query), [query]);

  if (!segments.some((segment) => segment.type !== "text")) return query;

  return segments.map((segment, index) => {
    if (segment.type === "field") {
      return (
        <span key={index} className="text-gray-500 dark:text-slate-400">
          {segment.text}
        </span>
      );
    }
    if (segment.type === "value") {
      return (
        <span
          key={index}
          className={`font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
        >
          {segment.text}
        </span>
      );
    }
    return <React.Fragment key={index}>{segment.text}</React.Fragment>;
  });
};

export default HighlightedQueryText;
