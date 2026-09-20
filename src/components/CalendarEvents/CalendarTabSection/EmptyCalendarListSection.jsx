import React, { useContext } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import EmptyCalendarIcon from "../../../assets/icons/EmptyCalendarIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { bgColor, outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { openCreateEvent } from "../../CreateEvent/createEventEvents";

const EmptyCalendarListSection = ({ isGoogleSignedIn }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div
      style={{ borderWidth: 1, height: "20.03rem" }}
      className="rounded-xl border-gray-200 dark:border-slate-700 flex justify-center items-center flex-col space-y-4 py-4 h-80"
    >
      <EmptyCalendarIcon width={50} height={50} />
      <div className="space-y-1 text-center">
        <h2 className="text-lg font-medium">
          {t(isGoogleSignedIn ? "noEventsForDay" : "noMeetings")}
        </h2>
        <p className="text-gray-600 font-light">
          {t(isGoogleSignedIn ? "noEventsForDayDescription" : "noMeetingsDescription")}
        </p>
      </div>
      {isGoogleSignedIn && (
        <button
          type="button"
          onClick={openCreateEvent}
          className={`group flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <PlusIcon
            width={16}
            height={16}
            className="transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:rotate-90 group-focus-visible:rotate-90"
          />
          {t("createEvent")}
        </button>
      )}
    </div>
  );
};

const mapStateToProps = (state) => ({
  isGoogleSignedIn: state.user.isSignedIn,
});

export default connect(mapStateToProps)(EmptyCalendarListSection);
