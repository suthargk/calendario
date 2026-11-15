import { useMemo } from "react";

import dayjs from "dayjs";

import { useCreateEvent } from "../CreateEventContext";
import { formatConflictTitles, formatDate, formatMinutesAsTime } from "../formatters";
import { fill } from "../repeatLabels";
import DayTimeline from "../parts/DayTimeline";
import SubHeader from "../parts/SubHeader";
import { Group, Row, SectionLabel, SheetBody } from "../parts/ui";
import { getEventPlacement, getSlots, toClock } from "../scheduleSuggestions";
import { findConflicts, getFormInterval } from "../useDayAgenda";
import useGuestBusy from "../useGuestBusy";

const SLOT_ROWS = 5;

// "Conflicts with "Standup"" for your own events; a guest's busy time
// already reads as a sentence ("Priya is busy").
const describeConflicts = (conflicts, t) => {
  const own = conflicts.filter((item) => !item.isGuest);
  const guests = [...new Set(conflicts.filter((item) => item.isGuest).map((item) => item.title))];
  return [own.length ? fill(t("conflictsWith"), { title: formatConflictTitles(own, t) }) : "", ...guests]
    .filter(Boolean)
    .join(" · ");
};

const Availability = ({ isFree, t }) =>
  isFree ? (
    <span className="flex items-center gap-1.5 text-[12px] font-medium text-green-600 dark:text-green-400">
      <span className="h-2 w-2 rounded-full border-[1.5px] border-current" />
      {t("available")}
    </span>
  ) : (
    <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-red-500" aria-label={t("busy")} />
  );

// "Smart suggestions" and the "live day preview" in one page: the slots
// nearest the current start (free ones and clashing ones alike, so
// availability is visible), then the day laid out on a timeline.
const ScheduleView = () => {
  const { form, dispatch, back, agenda: ownAgenda, t, language, timeFormat, currentAccount } = useCreateEvent();
  // The guests' busy times count too, where their calendars can be read.
  const guestBusy = useGuestBusy({ form, currentAccount, t });
  const agenda = useMemo(
    () => [...ownAgenda, ...guestBusy.items].sort((a, b) => a.startMs - b.startMs),
    [ownAgenda, guestBusy.items],
  );

  const model = useMemo(() => {
    const interval = getFormInterval(form);
    const placement = getEventPlacement(form, interval);
    const now = dayjs().tz(form.timeZone);
    const isToday = now.format("YYYY-MM-DD") === form.startDate;
    const dayStart = dayjs.tz(form.startDate, form.timeZone).startOf("day");

    return {
      placement,
      conflicts: findConflicts(agenda, interval),
      slots: getSlots({ agenda, form, placement })
        .slice(0, SLOT_ROWS)
        .sort((a, b) => a.start - b.start),
      nowMin: isToday ? now.diff(dayStart, "minute") : null,
    };
  }, [agenda, form]);

  const { placement, conflicts, slots, nowMin } = model;

  return (
    <>
      <SubHeader
        title={t("suggestedTimes")}
        subtitle={fill(t("suggestedTimesNote"), {
          date: formatDate(form.startDate, language, { withYear: false }),
        })}
        centered
      />
      <SheetBody>
        <div
          role="status"
          className={`rounded-lg px-3 py-2 text-[12px] font-medium ${
            conflicts.length
              ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
              : "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
          }`}
        >
          {conflicts.length ? describeConflicts(conflicts, t) : t("scheduleFree")}
        </div>

        {guestBusy.hasGuests && (
          <p role="status" className="text-[11.5px] leading-snug text-gray-500 dark:text-slate-400">
            {guestBusy.status === "loading"
              ? t("guestBusyChecking")
              : guestBusy.status === "failed"
                ? t("guestBusyFailed")
                : [
                    guestBusy.checked.length ? fill(t("guestBusyIncluded"), { names: guestBusy.checked.join(", ") }) : "",
                    guestBusy.unavailable.length ? fill(t("guestBusyUnavailable"), { names: guestBusy.unavailable.join(", ") }) : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
          </p>
        )}

        {slots.length ? (
          <Group>
            {slots.map((slot) => (
              <Row
                key={slot.start}
                label={`${formatMinutesAsTime(slot.start, language, timeFormat)} – ${formatMinutesAsTime(slot.end, language, timeFormat)}`}
                subtitle={slot.conflict ? describeConflicts([slot.conflict], t) : null}
                trailing={<Availability isFree={!slot.conflict} t={t} />}
                chevron={false}
                onClick={() => {
                  dispatch({ type: "setStart", patch: { startTime: toClock(slot.start) } });
                  back();
                }}
              />
            ))}
          </Group>
        ) : (
          <p className="text-[12px] text-gray-500 dark:text-slate-400">{t("noSuggestedTimes")}</p>
        )}

        <div>
          <SectionLabel>{t("dayPreview")}</SectionLabel>
          <DayTimeline
            agenda={agenda}
            newEvent={{
              startMin: placement.startMin,
              endMin: placement.endMin,
              title: form.title || t("newEvent"),
              label: `${formatMinutesAsTime(placement.startMin, language, timeFormat)} – ${formatMinutesAsTime(placement.endMin, language, timeFormat)}`,
            }}
            nowMin={nowMin}
            language={language}
            timeFormat={timeFormat}
          />
        </div>
      </SheetBody>
    </>
  );
};

export default ScheduleView;
