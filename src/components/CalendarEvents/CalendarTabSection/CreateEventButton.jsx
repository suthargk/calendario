import { useContext } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { bgColor, outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { openCreateEvent } from "../../CreateEvent/createEventEvents";
import { selectIsProviderConnected } from "../../../store/selectors";

// One button for both providers — which account and calendar an event goes
// to is chosen inside the sheet itself (Calendar picker), not by which
// button opened it.
//
// It's a round icon-only button that floats over the bottom right of the
// list; its label slides open on hover or keyboard focus, and stays open on
// touch devices, which have no hover to reveal it. The plus turns a quarter
// as the label opens.
const CreateEventButton = ({
  isGoogleSignedIn,
  isOutlookSignedIn,
  // Steps aside when the list is empty — the empty state carries its own,
  // larger "Create Event" prompt.
  isListEmpty = false,
  className = "",
  // The Tasks tab reuses it as New Task.
  label,
  onClick = openCreateEvent,
}) => {
  const { t } = useTranslation();
  const text = label || t("createEvent");
  const { accentColor } = useContext(AccentColorContext);

  if (isListEmpty || (!isGoogleSignedIn && !isOutlookSignedIn)) return null;

  const accentClass = `text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;

  return (
    <div className={`pointer-events-none ${className}`}>
      <button
        type="button"
        onClick={onClick}
        aria-label={text}
        className={`group pointer-events-auto flex items-center h-10 px-[13px] rounded-full shadow-lg hover:brightness-110 active:scale-95 transition-[filter,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accentClass}`}
      >
        <PlusIcon
          width={14}
          height={14}
          className="shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:rotate-90 group-focus-visible:rotate-90"
        />
        <span className="overflow-hidden whitespace-nowrap text-xs font-semibold transition-[max-width,margin,opacity] duration-200 ease-out motion-reduce:transition-none max-w-0 ml-0 opacity-0 group-hover:max-w-[12rem] group-hover:ml-2 group-hover:opacity-100 group-focus-visible:max-w-[12rem] group-focus-visible:ml-2 group-focus-visible:opacity-100 [@media(hover:none)]:max-w-[12rem] [@media(hover:none)]:ml-2 [@media(hover:none)]:opacity-100">
          {text}
        </span>
      </button>
    </div>
  );
};

const mapStateToProps = (state) => ({
  isGoogleSignedIn: selectIsProviderConnected(state, "google"),
  isOutlookSignedIn: selectIsProviderConnected(state, "outlook"),
});

export default connect(mapStateToProps)(CreateEventButton);
