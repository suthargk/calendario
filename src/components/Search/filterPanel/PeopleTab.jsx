import {
  ORGANIZER_FILTER_OPTIONS,
  RSVP_STATUS_FILTER_OPTIONS,
  SIZE_FILTER_OPTIONS,
} from "../searchUtils";
import { chipPeople } from "./people";
import PersonTokenInput from "./PersonTokenInput";
import { PillRow, SheetSection, ToggleRow } from "./sheetParts";

// A name/email filter: kept local while typing, committed on blur or Enter
// (see useFilterPanelLocalInputs).
const PersonInput = ({ label, value, onChange, onCommit, placeholder, focusRingClass }) => (
  <label className="block min-w-0 space-y-1">
    <span className="block text-[11px] text-gray-500 dark:text-[#8a93a6]">{label}</span>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit();
        }
      }}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
      className={`w-full h-8 px-2.5 rounded-lg border text-[11px] border-gray-200 bg-white text-gray-800 placeholder:text-gray-400 dark:border-[#262d3b] dark:bg-[#171c28] dark:text-[#edeff4] dark:placeholder:text-[#8a93a6] ${focusRingClass}`}
    />
  </label>
);

// Who's involved: the people it's with, the host, how many, your own
// answer, and two switches for outside guests and unanswered invites.
const PeopleTab = ({
  attendeeChip,
  setWithPeople,
  people,
  organizerChip,
  applyOrganizer,
  organizerInput,
  setOrganizerInput,
  commitOrganizer,
  sizeChip,
  applySize,
  rsvpChip,
  applyRsvpStatus,
  externalChip,
  toggleExternalAttendees,
  awaitingChip,
  toggleAwaitingResponses,
  focusRingClass,
  t,
}) => {
  const rowProps = { focusRingClass, t };
  return (
    <div className="space-y-5">
      <SheetSection title={t("withLabel")}>
        <PersonTokenInput
          values={chipPeople(attendeeChip)}
          onChange={setWithPeople}
          people={people}
          placeholder={t("addPerson")}
          focusRingClass={focusRingClass}
          t={t}
        />
      </SheetSection>

      <SheetSection title={t("hostedByLabel")} hint={t("pickOne")}>
        <PillRow options={ORGANIZER_FILTER_OPTIONS} chip={organizerChip} onPick={applyOrganizer} {...rowProps} />
        <PersonInput
          label={t("organizerFilterLabel")}
          value={organizerInput}
          onChange={setOrganizerInput}
          onCommit={commitOrganizer}
          placeholder={t("organizerFilterPlaceholder")}
          focusRingClass={focusRingClass}
        />
      </SheetSection>

      <SheetSection title={t("sizeLabel")} hint={t("pickOne")}>
        <PillRow options={SIZE_FILTER_OPTIONS} chip={sizeChip} onPick={applySize} {...rowProps} />
      </SheetSection>

      <SheetSection title={t("myRsvpStatus")} hint={t("pickOne")}>
        <PillRow options={RSVP_STATUS_FILTER_OPTIONS} chip={rsvpChip} onPick={applyRsvpStatus} {...rowProps} />
      </SheetSection>

      <div className="space-y-2">
        <ToggleRow
          title={t("externalAttendees")}
          helper={t("externalAttendeesHelper")}
          isOn={Boolean(externalChip)}
          onToggle={toggleExternalAttendees}
          focusRingClass={focusRingClass}
        />
        <ToggleRow
          title={t("awaitingResponses")}
          helper={t("awaitingResponsesHelper")}
          isOn={Boolean(awaitingChip)}
          onToggle={toggleAwaitingResponses}
          focusRingClass={focusRingClass}
        />
      </div>
    </div>
  );
};

export default PeopleTab;
