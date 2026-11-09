import PrevChevron from "../../assets/icons/PrevChevron";
import SearchInputActionButtons from "./SearchInputActionButtons";

// The search header — back button, the borderless plain-text input, and
// the clear + Filters buttons. It bleeds past the app's 13px padding so its
// divider runs edge to edge. The filter sheet opens below it (FilterSheet);
// usePageDismissEffects treats this whole header (searchBoxRef) as "inside"
// that sheet, so the Filters button toggles it rather than reopening it.
const SearchInputBar = (props) => {
  const {
    focusRingClass,
    query,
    setQuery,
    isSearching,
    clearSearch,
    searchBoxRef,
    onClose,
    inputRef,
    upcomingEvents,
    t,
  } = props;
  // With nothing coming up, the browse page says so and points at the past
  // (UpcomingClearState) — the box hints the same.
  const placeholder =
    !isSearching && upcomingEvents.length === 0
      ? t("searchPastPlaceholder")
      : t("searchEventsPlaceholder");

  return (
    <div className="relative -mx-[13px] -mt-[13px]">
      <div
        ref={searchBoxRef}
        className="flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 border-b border-gray-100 dark:border-slate-800"
      >
        <button
          type="button"
          onClick={() => {
            // Same as Escape: a search (text or filters) steps back to the
            // browse page first, and only the browse page leaves search.
            if (isSearching) clearSearch();
            else onClose();
          }}
          aria-label={t("back")}
          className={`shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-100 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors duration-150 ${focusRingClass}`}
        >
          <PrevChevron width={7} height={11} />
        </button>
        {/* Plain text only: filters live in the panel and the date tabs,
            not in the box. */}
        <input
          id="search-events-input"
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          enterKeyHint="search"
          spellCheck={false}
          autoComplete="off"
          aria-label={placeholder}
          placeholder={placeholder}
          className="flex-1 min-w-0 h-8 px-0.5 border-0 bg-transparent text-[13px] text-gray-800 caret-gray-700 placeholder:text-gray-400 dark:text-slate-100 dark:caret-slate-200 dark:placeholder:text-slate-500 focus:outline-none focus:ring-0"
        />
        <SearchInputActionButtons {...props} />
      </div>
    </div>
  );
};

export default SearchInputBar;
