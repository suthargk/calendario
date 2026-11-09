import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import CreateEventHost from "../CreateEvent/CreateEventHost";
import BrowseSection from "./BrowseSection";
import useSearchPage from "./hooks/useSearchPage";
import KeyboardHintsFooter from "./KeyboardHintsFooter";
import ResultsSection from "./ResultsSection";
import FilterSheet from "./FilterSheet";
import SearchInputBar from "./SearchInputBar";
import SearchQuickTabs from "./SearchQuickTabs";
import UndoToast from "./UndoToast";
import { selectAllActiveAccounts } from "../../store/selectors";

const SearchPage = (props) => {
  const page = useSearchPage(props);
  // The browse page with nothing coming up (UpcomingClearState).
  const isBrowseEmpty = !page.isSearching && page.upcomingEvents.length === 0;

  return (
    <>
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.15 }}
        className="w-full h-full flex flex-col"
        onKeyDown={page.handleKeyDown}
      >
        <SearchInputBar {...page} />

        {/* Everything under the header — the filter sheet slides up over
            exactly this area, leaving the search bar visible above it. */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          <SearchQuickTabs {...page} />
          <UndoToast {...page} />

          {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
            regions. onFocus sends focus straight back to the input whenever
            the container itself (not a descendant) is the direct target — the
            keydown handler's Enter branch only activates the highlighted row
            while the input itself is focused. */}
          <div
            className="flex-1 min-h-0 overflow-y-auto pt-3 space-y-4 focus:outline-none"
            tabIndex={-1}
            onFocus={(e) => {
              if (e.target === e.currentTarget) page.inputRef.current?.focus();
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              {page.isSearching ? (
                <ResultsSection {...page} />
              ) : (
                <BrowseSection {...page} />
              )}
            </AnimatePresence>
          </div>

          <KeyboardHintsFooter
            visible={page.navigableItems.length > 0 || isBrowseEmpty}
            escOnly={isBrowseEmpty}
            t={page.t}
          />
          <FilterSheet {...page} />
        </div>
      </motion.div>
      {/* The edit sheet for a result's "Edit event". A sibling rather than a
        child: its keystrokes would otherwise bubble (through the portal)
        into the page's own keyboard navigation above. */}
      <CreateEventHost
        setIsEventSectionLoading={props.setIsEventSectionLoading}
        setIsHolidaySectionLoading={props.setIsHolidaySectionLoading}
      />
    </>
  );
};

const mapStateToProps = (state) => {
  return {
    confirmedEventList: state.events.confirmedEventList,
    currentMonth: state.calendar.month,
    currentYear: state.calendar.year,
    // Every connected account, each with its calendars and which of them
    // are synced — the search runs against all of them.
    searchAccounts: selectAllActiveAccounts(state),
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapDispatchToProps)(SearchPage);
