import { useMemo, useState } from "react";

import { findSuggestableChipTypos, replaceQueryToken } from "../searchUtils";

// Every completed operator token whose value isn't recognized but is close
// enough to a real one to suggest a fix for (see findSuggestableChipTypos)
// — suppressed while the field-value autocomplete dropdown for that same
// token is open (the user is still mid-edit, so the two would otherwise
// show contradictory UI for the same word at once).
export default function useChipTypos(
  queryChips,
  isAutocompleteOpen,
  setQuery,
  inputRef,
) {
  // The raw text of a "did you mean" hint the user dismissed via its own
  // close button — compared by exact substring, so editing the token at all
  // (which changes its raw text) naturally un-dismisses it.
  const [dismissedChipTypoRaw, setDismissedChipTypoRaw] = useState(null);

  const chipTypos = useMemo(
    () => findSuggestableChipTypos(queryChips),
    [queryChips],
  );
  const visibleChipTypo = isAutocompleteOpen
    ? null
    : chipTypos.find((chip) => chip.raw !== dismissedChipTypoRaw) || null;

  const applyChipTypoFix = (chipTypo) => {
    setQuery((prev) =>
      replaceQueryToken(
        prev,
        chipTypo.raw,
        `${chipTypo.field}:${chipTypo.suggestion}`,
      ),
    );
    inputRef.current?.focus();
  };

  return { visibleChipTypo, applyChipTypoFix, setDismissedChipTypoRaw };
}
