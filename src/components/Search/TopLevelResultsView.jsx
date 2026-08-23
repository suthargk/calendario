import { motion } from "framer-motion";

import SearchEventRow from "./SearchEventRow";
import SectionTitle from "./SectionTitle";

// The collapsed top-level results, date-sectioned (Today/Tomorrow first,
// then month sections). A series entry renders as one clickable summary
// row (drilling into SeriesResultsView on activation); a one-off event
// renders via renderEventRow, same as the browse page's upcoming list.
const TopLevelResultsView = ({
  groupedTopLevelResults,
  trimmedQuery,
  activeIndex,
  activeRowRef,
  isSearchResultPast,
  handleActivateItem,
  renderEventRow,
  t,
}) => (
  <motion.div
    key="top-level"
    initial={{ opacity: 0, x: -8 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -8 }}
    transition={{ duration: 0.15 }}
    className="space-y-3"
  >
    {groupedTopLevelResults.map((group) => (
      <div key={group.key} className="space-y-1">
        <SectionTitle accent>
          {group.labelKey ? t(group.labelKey) : group.label}
          {group.labelKey === "today" && group.label
            ? ` · ${group.label}`
            : ""}
        </SectionTitle>
        <div className="space-y-0.5">
          {group.items.map(({ item, index }) =>
            item.kind === "series" ? (
              <SearchEventRow
                key={item.seriesKey}
                event={item.event}
                query={trimmedQuery}
                isActive={index === activeIndex}
                isPast={isSearchResultPast(item.event)}
                seriesCount={item.count}
                onSelect={() => handleActivateItem(item)}
                rowRef={index === activeIndex ? activeRowRef : null}
              />
            ) : (
              renderEventRow(item.event, index)
            ),
          )}
        </div>
      </div>
    ))}
  </motion.div>
);

export default TopLevelResultsView;
