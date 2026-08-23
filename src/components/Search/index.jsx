import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import BrowseSection from "./BrowseSection";
import useSearchPage from "./hooks/useSearchPage";
import ChipTypoBanner from "./ChipTypoBanner";
import KeyboardHintsFooter from "./KeyboardHintsFooter";
import ResultsSection from "./ResultsSection";
import SearchInputBar from "./SearchInputBar";
import UndoToast from "./UndoToast";

const SearchPage = (props) => {
  const page = useSearchPage(props);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.15 }}
      className="w-full h-full flex flex-col"
      onKeyDown={page.handleKeyDown}
    >
      <SearchInputBar {...page} />
      <ChipTypoBanner {...page} />
      <UndoToast {...page} />

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions. onFocus sends focus straight back to the input whenever
          the container itself (not a descendant) is the direct target — the
          keydown handler's Enter branch only activates the highlighted row
          while the input itself is focused. */}
      <div
        className="flex-1 min-h-0 overflow-y-auto mt-3 space-y-4 focus:outline-none"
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

      <KeyboardHintsFooter visible={page.navigableItems.length > 0} t={page.t} />
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    confirmedEventList: state.events.confirmedEventList,
    currentMonth: state.calendar.month,
    currentYear: state.calendar.year,
    isGoogleSignedIn: state.user.isSignedIn,
    googleEmail: state.user.profile?.email,
    googleCalendarList: state.calendars.list,
    googleCalendarEnabledIds: state.calendars.enabledIds,
    isOutlookSignedIn: state.outlookUser.isSignedIn,
    outlookEmail: state.outlookUser.profile?.email,
    outlookCalendarList: state.outlookCalendars.list,
    outlookCalendarEnabledIds: state.outlookCalendars.enabledIds,
    isZoomSignedIn: state.zoomUser.isSignedIn,
    zoomEmail: state.zoomUser.profile?.email,
  };
};

const mapDispatchToProps = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapDispatchToProps)(SearchPage);
