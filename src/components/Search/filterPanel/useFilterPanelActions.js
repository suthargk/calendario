import useDateActions from "./useDateActions";
import useMeetingActions from "./useMeetingActions";
import usePeopleStatusMoreActions from "./usePeopleStatusMoreActions";

// Every control in the panel just adds/replaces/removes one of the
// when:/has:/attendee:/from: operator chips searchUtils.js recognizes, so
// typed queries and panel-driven ones stay a single source of truth (the
// chip row under the search input, and its highlighted syntax, reflect
// panel picks exactly the same way they'd reflect hand-typed ones). Split
// by tab grouping into useDateActions/useMeetingActions/
// usePeopleStatusMoreActions — this hook just composes them into the one
// flat object FilterPanel spreads into each tab's content component.
export default function useFilterPanelActions({
  query,
  onQueryChange,
  onClearCalendars,
  chipState,
  localInputs,
}) {
  const dateActions = useDateActions({ query, onQueryChange, chipState, localInputs });
  const meetingActions = useMeetingActions({ query, onQueryChange, chipState });
  const peopleStatusMoreActions = usePeopleStatusMoreActions({
    query,
    onQueryChange,
    onClearCalendars,
    chipState,
    localInputs,
  });

  return { ...dateActions, ...meetingActions, ...peopleStatusMoreActions };
}
