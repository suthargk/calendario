import React, { useContext } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import EmptyCalendarIcon from "../../../assets/icons/EmptyCalendarIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { bgColor, outlineColor, subtleBgColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { openCreateEvent } from "../../CreateEvent/createEventEvents";
import { selectIsProviderConnected } from "../../../store/selectors";

const EmptyCalendarListSection = ({ isGoogleSignedIn, isOutlookSignedIn }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const isSignedIn = isGoogleSignedIn || isOutlookSignedIn;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      style={{ borderWidth: 1, height: "20.03rem" }}
      className="rounded-xl border-gray-200 dark:border-slate-700 bg-gray-50/60 dark:bg-slate-800/30 flex justify-center items-center flex-col space-y-4 py-4 h-80"
    >
      <div
        className={`flex items-center justify-center w-20 h-20 rounded-full ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`}
      >
        <EmptyCalendarIcon width={36} height={36} />
      </div>
      <div className="space-y-1.5 text-center px-8">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t(isSignedIn ? "noEventsForDay" : "noMeetings")}
        </h2>
        <p className="text-sm text-gray-500 dark:text-slate-400 leading-relaxed">
          {t(isSignedIn ? "noEventsForDayDescription" : "noMeetingsDescription")}
        </p>
      </div>
      {isSignedIn && (
        <button
          type="button"
          onClick={openCreateEvent}
          className={`group flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-black/10 transition hover:brightness-110 hover:-translate-y-0.5 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <PlusIcon
            width={16}
            height={16}
            className="transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:rotate-90 group-focus-visible:rotate-90"
          />
          {t("createEvent")}
        </button>
      )}
    </motion.div>
  );
};

const mapStateToProps = (state) => ({
  isGoogleSignedIn: selectIsProviderConnected(state, "google"),
  isOutlookSignedIn: selectIsProviderConnected(state, "outlook"),
});

export default connect(mapStateToProps)(EmptyCalendarListSection);
