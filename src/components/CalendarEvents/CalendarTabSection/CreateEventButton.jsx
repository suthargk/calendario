import { useContext } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { bgColor, outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { openCreateEvent } from "../../CreateEvent/createEventEvents";
import { getOutlookCreateEventUrl } from "../../../utils/createEventUrl";

// Zoom is read-only here, so only Google and Outlook can host a new event.
// Google events are created in-app (the sheet mounted by CreateEventHost);
// Outlook has no in-app editor yet, so it still opens Outlook's own
// new-event page. With both connected there's no way to guess which the user
// means, so each gets its own button, told apart by a provider suffix.
//
// It's a round icon-only button that floats over the bottom right of the
// list; its label slides open on hover or keyboard focus, and stays open on
// touch devices, which have no hover to reveal it. The plus turns a quarter
// as the label opens.
const CreateEventButton = ({
  currentFullDate,
  isGoogleSignedIn,
  isOutlookSignedIn,
  // Google's entry steps aside when the list is empty — the empty state
  // carries its own, larger "Create Event" prompt.
  isListEmpty = false,
  className = "",
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  const providers = [
    isGoogleSignedIn && { key: "google", label: "Google", onClick: openCreateEvent },
    isOutlookSignedIn && {
      key: "outlook",
      label: "Outlook",
      href: getOutlookCreateEventUrl(currentFullDate),
    },
  ].filter(Boolean);

  const hasMultipleProviders = providers.length > 1;
  const visibleProviders = providers.filter(
    ({ key }) => !(key === "google" && isListEmpty),
  );

  if (!visibleProviders.length) return null;

  const accentClass = `text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`;
  const getLabel = (providerLabel) =>
    hasMultipleProviders
      ? `${t("createEvent")} · ${providerLabel}`
      : t("createEvent");
  const buttonClass = `group pointer-events-auto flex items-center h-10 px-[13px] rounded-full shadow-lg hover:brightness-110 active:scale-95 transition-[filter,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accentClass}`;

  return (
    <div
      className={`flex flex-col items-end gap-2 pointer-events-none ${className}`}
    >
      {visibleProviders.map(({ key, label, href, onClick }) => {
        const content = (
          <>
            <PlusIcon
              width={14}
              height={14}
              className="shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:rotate-90 group-focus-visible:rotate-90"
            />
            <span className="overflow-hidden whitespace-nowrap text-xs font-semibold transition-[max-width,margin,opacity] duration-200 ease-out motion-reduce:transition-none max-w-0 ml-0 opacity-0 group-hover:max-w-[12rem] group-hover:ml-2 group-hover:opacity-100 group-focus-visible:max-w-[12rem] group-focus-visible:ml-2 group-focus-visible:opacity-100 [@media(hover:none)]:max-w-[12rem] [@media(hover:none)]:ml-2 [@media(hover:none)]:opacity-100">
              {getLabel(label)}
            </span>
          </>
        );

        return href ? (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={getLabel(label)}
            className={buttonClass}
          >
            {content}
          </a>
        ) : (
          <button
            key={key}
            type="button"
            onClick={onClick}
            aria-label={getLabel(label)}
            className={buttonClass}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
};

const mapStateToProps = (state) => ({
  currentFullDate: state.calendar,
  isGoogleSignedIn: state.user.isSignedIn,
  isOutlookSignedIn: state.outlookUser.isSignedIn,
});

export default connect(mapStateToProps)(CreateEventButton);
