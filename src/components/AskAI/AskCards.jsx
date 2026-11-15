import { useState } from "react";

import dayjs from "dayjs";

import CopyIcon from "../../assets/icons/CopyIcon";
import RepeatIcon from "../../assets/icons/RepeatIcon";
import useTimeFormat from "../../hooks/useTimeFormat";
import SearchIcon from "../../assets/icons/SearchIcon";
import { useTranslation } from "../../i18n";
import { formatDurationShort } from "../../utils/timeFormat";
import Checkbox from "../common/Checkbox";
import useAccentClasses from "../common/useAccentClasses";
import { fill, getRepeatLabel } from "../CreateEvent/repeatLabels";
import { formatFreeTimes } from "../Insights/logic/availability";
import useCopyState from "../Insights/useCopyState";
import {
  Card,
  Change,
  Chip,
  countText,
  EventLine,
  KeyedNote,
  Label,
  Note,
  Radio,
  RadioGroup,
  useEventTimeText,
} from "./AskParts";
import { eventEnd, eventStart, isAllDayEvent, myResponse, otherGuests } from "./logic/askMatch";

// The card for each item of a plan (see logic/askResolve.js). Cards only
// show and collect choices; AskHost runs things.

const RESPONSE_KEYS = { accepted: "askAnswerYes", tentative: "askAnswerMaybe", declined: "askAnswerNo", needsAction: "askNotAnswered" };

const providerName = (provider) => (provider === "outlook" ? "Outlook" : provider === "zoom" ? "Zoom" : "Google");

// --- Create -----------------------------------------------------------------

const FormLine = ({ label, children }) => (
  <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2 text-[12.5px]">
    <span className="text-gray-500 dark:text-slate-400">{label}</span>
    <span className="min-w-0 text-gray-800 dark:text-slate-100">{children}</span>
  </div>
);

const GuestEmailInput = ({ guest, onSubmit, disabled }) => {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] text-gray-700 dark:text-slate-200">{fill(t("askWhoIs"), { name: guest.who })}</span>
      {guest.options?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {guest.options.map((option) => (
            <Chip key={option.email} onClick={() => onSubmit(option.email)} disabled={disabled}>
              {option.name ? `${option.name} · ${option.email}` : option.email}
            </Chip>
          ))}
        </div>
      )}
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(value.trim());
        }}
      >
        <input
          type="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("askGuestEmailPlaceholder")}
          aria-label={fill(t("askWhoIs"), { name: guest.who })}
          disabled={disabled}
          className="h-8 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2.5 text-[12.5px] text-gray-900 outline-none focus:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50"
        />
        <Chip onClick={() => valid && onSubmit(value.trim())} disabled={!valid || disabled}>
          {t("askAdd")}
        </Chip>
        <Chip onClick={() => onSubmit(null)} disabled={disabled}>
          {t("askSkip")}
        </Chip>
      </form>
    </div>
  );
};

export const CreateCard = ({ item, onSlot, onGuestEmail, disabled }) => {
  const { t, language } = useTranslation();
  const { range, time } = useEventTimeText();
  const { form, account, calendar } = item;
  const start = dayjs(`${form.startDate}T${form.allDay ? "00:00" : form.startTime}`);
  const end = form.allDay ? dayjs(form.endDate).add(1, "day") : dayjs(`${form.endDate}T${form.endTime}`);
  const repeat = form.repeat.type !== "none" ? getRepeatLabel(form.repeat, form.startDate, t, language) : null;
  const reminders =
    form.reminders === null
      ? t("askDefaultReminder")
      : form.reminders.length
        ? form.reminders.map((reminder) => formatDurationShort(reminder.minutes)).join(", ")
        : t("askNoReminders");
  const video = form.addMeet ? "Google Meet" : form.addTeamsMeeting ? "Microsoft Teams" : null;

  return (
    <Card>
      <div className="flex items-center gap-2">
        <span className="h-8 w-1 rounded-sm bg-blue-500" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-gray-900 dark:text-slate-50">{form.title || t("noTitle")}</p>
          <p className="truncate text-[12px] text-gray-500 dark:text-slate-400">{range(start, end, form.allDay)}</p>
        </div>
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-200">
          {t("askNew")}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <FormLine label={t("askCalendar")}>
          {calendar?.summary || t("askPrimaryCalendar")} · {providerName(account.provider)}
        </FormLine>
        {repeat && (
          <FormLine label={t("repeat")}>
            <span className="inline-flex items-center gap-1">
              <RepeatIcon width={12} height={12} aria-hidden="true" />
              {repeat}
            </span>
          </FormLine>
        )}
        {form.guests.length > 0 && (
          <FormLine label={t("askGuests")}>
            {form.guests.map((guest) => guest.name || guest.email).join(", ")}
          </FormLine>
        )}
        {video && <FormLine label={t("askVideo")}>{video}</FormLine>}
        {form.location && <FormLine label={t("askPlace")}>{form.location}</FormLine>}
        {form.timeZone && form.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone && (
          <FormLine label={t("timeZone")}>{form.timeZone}</FormLine>
        )}
        <FormLine label={t("askReminder")}>{reminders}</FormLine>
      </div>

      {item.slots && (
        <div className="flex flex-col gap-1.5">
          <Label>{t("askFreeSlots")}</Label>
          {item.slots.length ? (
            <div className="grid grid-cols-3 gap-1.5">
              {item.slots.map((slot) => (
                <Chip
                  key={slot.start.valueOf()}
                  selected={item.slot?.start.valueOf() === slot.start.valueOf()}
                  onClick={() => onSlot(slot)}
                  disabled={disabled}
                >
                  {time(slot.start)}
                </Chip>
              ))}
            </div>
          ) : (
            <Note tone="warn">{t("askNoFreeSlots")}</Note>
          )}
          {!item.guestsChecked && <Note tone="plain">{t("askOnlyYourCalendars")}</Note>}
        </div>
      )}

      {item.unresolvedGuests.map((guest) => (
        <GuestEmailInput key={guest.who} guest={guest} onSubmit={(email) => onGuestEmail(guest.who, email)} disabled={disabled} />
      ))}

      {item.conflicts.length > 0 && (
        <Note tone="warn">
          {fill(t("askOverlaps"), { title: item.conflicts[0].summary || t("noTitle"), time: time(eventStart(item.conflicts[0])) })}
        </Note>
      )}
      {form.guests.length > 0 && <Note tone="info">{t("askGuestsGetInvite")}</Note>}
      {item.notes.map((note) => (
        <KeyedNote key={note.key} note={note} />
      ))}
    </Card>
  );
};

// --- Changes to existing events ----------------------------------------------

const RowChanges = ({ item, row }) => {
  const { t } = useTranslation();
  const { shortRange } = useEventTimeText();
  const changes = item.step.changes || {};
  const lines = [];
  if (row.newTimes) {
    const start = eventStart(row.event);
    lines.push(
      <Change
        key="time"
        from={shortRange(start, eventEnd(row.event), isAllDayEvent(row.event), row.newTimes.start)}
        to={shortRange(row.newTimes.start, row.newTimes.end, row.newTimes.allDay, start)}
      />,
    );
  }
  if (changes.title) lines.push(<Change key="title" from={row.event.summary} to={changes.title} />);
  if (row.destination) lines.push(<Change key="cal" from={row.event.calendarName} to={row.destination.summary} />);
  if (changes.location || changes.locationMode === "clear") {
    lines.push(<Change key="loc" from={row.event.location} to={changes.locationMode === "clear" ? t("askNone") : changes.location} />);
  }
  if (changes.notes || changes.notesMode === "clear") {
    lines.push(
      <Change key="notes" to={changes.notesMode === "clear" ? t("askNotesCleared") : `${changes.notesMode === "append" ? "+ " : ""}${changes.notes}`} />,
    );
  }
  item.addGuests?.forEach((guest) => lines.push(<Change key={guest.email} to={`+ ${guest.name || guest.email}`} />));
  changes.removeGuests?.forEach((who) => lines.push(<Change key={`-${who}`} to={`− ${who}`} />));
  changes.optionalGuests?.forEach((who) => lines.push(<Change key={`o${who}`} to={fill(t("askOptionalGuest"), { name: who })} />));
  if (changes.video) {
    lines.push(<Change key="video" to={changes.video === "remove" ? t("askVideoRemoved") : changes.video === "teams" ? "+ Microsoft Teams" : "+ Google Meet"} />);
  }
  if (changes.reminders) {
    lines.push(
      <Change key="rem" to={changes.reminders.length ? changes.reminders.map((r) => formatDurationShort(r.minutes)).join(", ") : t("askNoReminders")} />,
    );
  }
  if (changes.stopAfter) lines.push(<Change key="stop" to={fill(t("askEndsAfter"), { date: changes.stopAfter })} />);
  if (changes.repeat) lines.push(<Change key="rep" to={t("askRepeatAdded")} />);
  return lines.length ? <div className="flex flex-col gap-1 pl-[79px]">{lines}</div> : null;
};

const ReasonNote = ({ reason }) => {
  const { t } = useTranslation();
  return <Note tone="bad">{t(reason)}</Note>;
};

const guestsNoticeKey = (item, rows) => {
  const withGuests = rows.filter((row) => row.ok && row.selected && otherGuests(row.event).length);
  if (!withGuests.length) return null;
  if (item.op === "delete_event") return "askGuestsGetCancellation";
  if (item.op === "rsvp") return "askOrganizerSeesAnswer";
  if (item.op === "duplicate_event") return item.step.changes?.keepGuests ? "askGuestsGetInvite" : "askCopyWithoutGuests";
  return "askGuestsGetUpdate";
};

export const ScopePicker = ({ item, onScope, disabled }) => {
  const { t } = useTranslation();
  if (!item.scope || item.scope.options.length < 2) return null;
  const names = {
    this: ["thisEvent", "askScopeThis"],
    following: ["thisAndFollowingEvents", "askScopeFollowing"],
    all: ["allEvents", "askScopeAll"],
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{t("askWhichEvents")}</Label>
      <RadioGroup>
        {item.scope.options.map((option) => (
          <Radio
            key={option}
            selected={item.scope.value === option}
            title={t(names[option][0])}
            subtitle={t(names[option][1])}
            onSelect={() => !disabled && onScope(option)}
          />
        ))}
      </RadioGroup>
      {item.scope.followingUnsupported && <Note tone="warn">{t("askFollowingNotYet")}</Note>}
    </div>
  );
};

export const EventRowsCard = ({ item, onToggleRow, onDeclineInstead, onScope, onRsvp, disabled }) => {
  const { t } = useTranslation();
  const rows = item.rows;
  const many = rows.length > 1;
  const notice = guestsNoticeKey(item, rows);
  const selectedCount = rows.filter((row) => row.ok && row.selected).length;

  return (
    <Card tone={item.op === "delete_event" ? "danger" : "default"}>
      {many && (
        <div className="flex items-center justify-between">
          <Label>{countText(t, "askOneEvent", "askNEvents", rows.length)}</Label>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleRow(null, selectedCount === 0)}
            className="text-[12px] font-semibold text-blue-600 dark:text-blue-300"
          >
            {selectedCount === 0 ? t("askSelectAll") : t("askClear")}
          </button>
        </div>
      )}
      <div className="flex flex-col divide-y divide-gray-100 dark:divide-slate-700/60">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-col gap-1.5 py-2 first:pt-0 last:pb-0">
            <div className="flex items-center gap-2">
              {many && (
                <Checkbox
                  checked={row.ok && row.selected}
                  disabled={!row.ok || disabled}
                  onChange={(checked) => onToggleRow(row.key, checked)}
                  label={row.event.summary}
                />
              )}
              <div className="min-w-0 flex-1">
                <EventLine
                  event={row.event}
                  muted={!row.ok}
                  struck={item.op === "delete_event" && row.ok && row.selected}
                  meta={rowMeta(row, item, t)}
                  right={
                    row.asGuest && item.op === "delete_event" ? (
                      <Chip selected={row.declineInstead} onClick={() => onDeclineInstead(row.key)} disabled={disabled}>
                        {t("askDeclineInstead")}
                      </Chip>
                    ) : null
                  }
                />
              </div>
            </div>
            {row.ok && <RowChanges item={item} row={row} />}
            {!row.ok && row.reason && <ReasonNote reason={row.reason} />}
            {row.ok && row.conflicts.length > 0 && (
              <Note tone="warn">{fill(t("askNowOverlaps"), { title: row.conflicts[0].summary || t("noTitle") })}</Note>
            )}
          </div>
        ))}
      </div>
      {item.op === "rsvp" && (
        <div className="flex rounded-xl bg-gray-100 p-[3px] dark:bg-slate-700/60" role="radiogroup" aria-label={t("askGoing")}>
          {["accepted", "tentative", "declined"].map((response) => (
            <button
              key={response}
              type="button"
              role="radio"
              aria-checked={item.step.rsvp === response}
              disabled={disabled}
              onClick={() => onRsvp(response)}
              className={`h-8 flex-1 rounded-lg text-[12.5px] transition ${
                item.step.rsvp === response
                  ? "bg-white font-semibold text-gray-900 shadow-sm dark:bg-slate-900 dark:text-slate-50"
                  : "text-gray-500 dark:text-slate-400"
              }`}
            >
              {t(RESPONSE_KEYS[response])}
            </button>
          ))}
        </div>
      )}
      <ScopePicker item={item} onScope={onScope} disabled={disabled} />
      {item.capped && <Note tone="plain">{t("askCapped")}</Note>}
      {notice && <Note tone={item.op === "delete_event" ? "warn" : "info"}>{t(notice)}</Note>}
      {rows.some((row) => row.asGuest && item.op === "delete_event") && <Note tone="plain">{t("askGuestDeleteHint")}</Note>}
      {item.op === "join_meeting" && item.tier === "review" && rows[0] && (
        <Note tone="info">
          {fill(t("askJoinEarly"), { minutes: Math.max(0, eventStart(rows[0].event).diff(dayjs(), "minute")) })}
        </Note>
      )}
    </Card>
  );
};

const rowMeta = (row, item, t) => {
  const event = row.event;
  const bits = [];
  if (event.recurringEventId) bits.push(t("askRepeats"));
  if (item.op === "rsvp" || item.op === "delete_event") {
    if (row.asGuest || (event.organizer && !event.organizer.self)) {
      bits.push(fill(t("askInvitedBy"), { name: event.organizer?.displayName || event.organizer?.email || "" }));
      bits.push(t(RESPONSE_KEYS[myResponse(event) || "needsAction"]));
    } else if (otherGuests(event).length) {
      bits.push(countText(t, "askOneGuest", "askNGuests", otherGuests(event).length));
    } else {
      bits.push(t("askJustYou"));
    }
  } else {
    bits.push(event.calendarName || providerName(event.provider));
  }
  return bits.filter(Boolean).join(" · ");
};

// --- Picking -------------------------------------------------------------------

export const PickEventCard = ({ item, onChoose, onSearch, disabled }) => {
  const { t } = useTranslation();
  return (
    <Card>
      <Label>{t("askWhichOne")}</Label>
      <div className="flex flex-col gap-1.5">
        {item.candidates.map((event) => (
          <button
            key={`${event.accountId}:${event.id}`}
            type="button"
            disabled={disabled}
            onClick={() => onChoose(event)}
            className="rounded-xl border border-gray-200 p-2 text-left transition hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700/60 dark:hover:bg-slate-800"
          >
            <EventLine event={event} meta={`${event.calendarName || providerName(event.provider)}`} />
          </button>
        ))}
      </div>
      {item.target?.words && (
        <Chip onClick={() => onSearch(item.target.words)} disabled={disabled}>
          <SearchIcon width={12} height={12} aria-hidden="true" />
          {t("askSearchAll")}
        </Chip>
      )}
    </Card>
  );
};

export const PickTaskCard = ({ item, onChoose, disabled }) => {
  const { t } = useTranslation();
  return (
    <Card>
      <Label>{t("askWhichTask")}</Label>
      {item.taskCandidates.map((task) => (
        <button
          key={task.key}
          type="button"
          disabled={disabled}
          onClick={() => onChoose(task)}
          className="rounded-xl border border-gray-200 px-3 py-2 text-left text-[13px] transition hover:border-blue-300 dark:border-slate-700/60 dark:text-slate-100"
        >
          <span className="block font-semibold">{task.title}</span>
          <span className="block text-[11.5px] text-gray-500 dark:text-slate-400">
            {[task.listName, task.dueDate, task.completed ? t("askDone") : null].filter(Boolean).join(" · ")}
          </span>
        </button>
      ))}
    </Card>
  );
};

export const PickCalendarCard = ({ item, onChoose, disabled }) => {
  const { t } = useTranslation();
  return (
    <Card>
      <Label>{t("askWhichCalendar")}</Label>
      <RadioGroup>
        {item.calendarOptions.map(({ account, calendar }) => (
          <Radio
            key={`${account.key}:${calendar.id}`}
            selected={false}
            title={calendar.summary}
            subtitle={`${providerName(account.provider)} · ${account.email}`}
            onSelect={() => !disabled && onChoose(account, calendar)}
          />
        ))}
      </RadioGroup>
    </Card>
  );
};

export const NoneCard = ({ item, onChoose, onSearch, disabled }) => {
  const { t } = useTranslation();
  const { date } = useEventTimeText();
  const target = item.target || {};
  const what = target.words ? `“${target.words}”` : t("askThatEvent");
  return (
    <Card>
      <p className="text-[13px] text-gray-800 dark:text-slate-100">
        {target.date ? fill(t("askNothingOn"), { what, date: date(dayjs(target.date)) }) : fill(t("askNothingFound"), { what })}
      </p>
      {item.nearby?.length > 0 && (
        <>
          <Label>{t("askClosest")}</Label>
          {item.nearby.map((event) => (
            <button
              key={`${event.accountId}:${event.id}`}
              type="button"
              disabled={disabled}
              onClick={() => onChoose(event)}
              className="rounded-xl border border-gray-200 p-2 text-left hover:border-blue-300 dark:border-slate-700/60"
            >
              <EventLine event={event} />
            </button>
          ))}
        </>
      )}
      {target.words && (
        <Chip onClick={() => onSearch(target.words)} disabled={disabled}>
          <SearchIcon width={12} height={12} aria-hidden="true" />
          {fill(t("askSearchFor"), { what })}
        </Chip>
      )}
    </Card>
  );
};

export const BlockedCard = ({ item, onFollowUp }) => {
  const { t } = useTranslation();
  const event = item.rows?.find((row) => !row.ok)?.event;
  return (
    <Card>
      {event && <EventLine event={event} muted />}
      <Note tone={item.reason === "askUnsupported" ? "info" : "bad"}>
        {item.reason === "askUnsupported" && item.note ? fill(t("askCantDoThing"), { thing: item.note }) : t(item.reason)}
      </Note>
      {item.reason === "askWhyGuest" && (
        <div className="flex flex-wrap gap-1.5">
          <Chip onClick={() => onFollowUp(t("askFollowAccept"))}>{t("askAnswerYes")}</Chip>
          <Chip onClick={() => onFollowUp(t("askFollowMaybe"))}>{t("askAnswerMaybe")}</Chip>
          <Chip onClick={() => onFollowUp(t("askFollowDecline"))}>{t("askAnswerNo")}</Chip>
          {event?.htmlLink && (
            <Chip onClick={() => window.open(event.htmlLink, "_blank", "noopener")}>
              {fill(t("askOpenIn"), { provider: providerName(event.provider) })}
            </Chip>
          )}
        </div>
      )}
      {(item.reason === "askWhySpecialType" || item.reason === "askWhyRepeatRule") && event?.htmlLink && (
        <Chip onClick={() => window.open(event.htmlLink, "_blank", "noopener")}>
          {fill(t("askOpenIn"), { provider: providerName(event.provider) })}
        </Chip>
      )}
    </Card>
  );
};

// --- Tasks -------------------------------------------------------------------

export const TaskCard = ({ item }) => {
  const { t } = useTranslation();
  const { date, time } = useEventTimeText();
  if (item.op === "create_task") {
    const { form } = item;
    return (
      <Card>
        <div className="flex items-center gap-2">
          <span className="h-8 w-1 rounded-sm bg-emerald-500" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-gray-900 dark:text-slate-50">{form.title}</p>
            <p className="truncate text-[12px] text-gray-500 dark:text-slate-400">
              {[item.listName, form.provider === "microsoft" ? "Microsoft To Do" : "Google Tasks"].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-200">
            {t("askTask")}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <FormLine label={t("askDue")}>{form.dueDate ? date(dayjs(form.dueDate)) : t("askNoDueDate")}</FormLine>
          {form.reminder && <FormLine label={t("askReminder")}>{`${date(dayjs(form.reminder))} · ${time(dayjs(form.reminder))}`}</FormLine>}
          {form.important && <FormLine label={t("askImportant")}>✓</FormLine>}
          {form.recurrence && <FormLine label={t("repeat")}>{t("askRepeats")}</FormLine>}
          {form.notes && <FormLine label={t("askNotes")}>{form.notes}</FormLine>}
          {form.subtasks?.length > 0 && (
            <FormLine label={t("askSubtasks")}>{form.subtasks.map((subtask) => subtask.title).join(", ")}</FormLine>
          )}
          {item.linkEvent && <FormLine label={t("askBefore")}>{item.linkEvent.summary}</FormLine>}
        </div>
        {item.notes.map((note) => (
          <KeyedNote key={note.key} note={note} />
        ))}
      </Card>
    );
  }

  const verbs = { complete_task: "askMarkDone", reopen_task: "askMarkNotDone", delete_task: "askDeleteTask", edit_task: "askEditTask" };
  return (
    <Card tone={item.op === "delete_task" ? "danger" : "default"}>
      <Label>{t(verbs[item.op])}</Label>
      {item.taskRows.map(({ task }) => (
        <div key={task.key} className="flex flex-col gap-1">
          <p className={`text-[13.5px] font-semibold text-gray-900 dark:text-slate-50 ${item.op === "delete_task" ? "line-through opacity-70" : ""}`}>
            {task.title}
          </p>
          <p className="text-[11.5px] text-gray-500 dark:text-slate-400">
            {[task.listName, task.dueDate ? date(dayjs(task.dueDate)) : null].filter(Boolean).join(" · ")}
          </p>
          {item.op === "edit_task" && item.draft && (
            <div className="flex flex-col gap-1">
              {item.draft.title !== task.title && <Change from={task.title} to={item.draft.title} />}
              {item.draft.dueDate !== task.dueDate && (
                <Change from={task.dueDate ? date(dayjs(task.dueDate)) : t("askNoDueDate")} to={item.draft.dueDate ? date(dayjs(item.draft.dueDate)) : t("askNoDueDate")} />
              )}
              {item.draft.listId !== task.listId && <Change from={task.listName} to={t("askOtherList")} />}
              {(item.draft.notes || "") !== (task.notes || "") && <Change to={item.draft.notes || t("askNotesCleared")} />}
            </div>
          )}
          {item.linkEvent !== undefined && (
            <Change to={item.linkEvent ? fill(t("askLinkedTo"), { title: item.linkEvent.summary }) : t("askUnlinked")} />
          )}
        </div>
      ))}
      {item.notes.map((note) => (
        <KeyedNote key={note.key} note={note} />
      ))}
    </Card>
  );
};

// --- Answers -------------------------------------------------------------------

// Copies free times as text to paste into an email or chat.
const CopyFreeTimesButton = ({ days, wide = false }) => {
  const { t, language } = useTranslation();
  const timeFormat = useTimeFormat();
  const accent = useAccentClasses();
  const [copyState, copy] = useCopyState();
  const text = formatFreeTimes(days, { locale: language, timeFormat, intro: t("shareFreeIntro") });
  return (
    <>
      <button
        type="button"
        onClick={() => copy(text)}
        className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold ${wide ? `w-full ${accent.solid}` : `self-start border border-gray-200 bg-white text-gray-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100`} ${accent.focus}`}
      >
        <CopyIcon width={13} height={13} aria-hidden="true" />
        {copyState === "copied" ? t("shareFreeCopied") : t("shareFreeCopy")}
      </button>
      {copyState === "failed" && <p role="alert" className="text-[12px] text-red-600 dark:text-red-400">{t("shareFreeCopyFailed")}</p>}
    </>
  );
};

export const AnswerCard = ({ item, onOpenEvent, onFollowUp }) => {
  const { t } = useTranslation();
  const { time, date } = useEventTimeText();
  const accent = useAccentClasses();
  const { answer } = item;

  if (answer.kind === "next") {
    if (!answer.event) return <Card><p className="text-[13.5px] font-semibold text-gray-900 dark:text-slate-50">{t("askNothingNext")}</p></Card>;
    return (
      <Card tone="accent">
        <p className="text-[12.5px] font-semibold text-blue-700 dark:text-blue-200">
          {answer.isNow ? t("askHappeningNow") : fill(t("askStartsIn"), { time: formatDurationShort(answer.startsInMinutes) })}
        </p>
        <EventLine event={answer.event} />
        <div className="flex gap-2">
          <button type="button" onClick={() => onOpenEvent(answer.event)} className="h-8 flex-1 rounded-lg border border-gray-200 bg-white text-[12.5px] font-semibold text-gray-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
            {t("details")}
          </button>
          {answer.event.hangoutLink && (
            <a href={answer.event.hangoutLink} target="_blank" rel="noreferrer" className={`flex h-8 flex-1 items-center justify-center rounded-lg text-[12.5px] font-semibold ${accent.solid}`}>
              {t("join")}
            </a>
          )}
        </div>
        {answer.later?.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label>{t("askAfterThat")}</Label>
            {answer.later.map((event) => (
              <EventLine key={event.id} event={event} />
            ))}
          </div>
        )}
      </Card>
    );
  }

  if (answer.kind === "free_at") {
    const free = answer.windows.map((window) => `${time(window.start)} – ${time(window.end)}`).join(", ");
    return (
      <Card>
        <p className={`text-[14px] font-semibold ${answer.free ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
          {answer.free
            ? fill(t("askFreeYes"), { time: time(answer.start), date: date(answer.start) })
            : fill(t("askFreeNo"), { title: answer.conflicts[0].summary || t("noTitle"), time: `${time(eventStart(answer.conflicts[0]))} – ${time(eventEnd(answer.conflicts[0]))}` })}
        </p>
        {!answer.free && free && <p className="text-[12.5px] text-gray-600 dark:text-slate-300">{fill(t("askFreeAround"), { times: free })}</p>}
        {answer.conflicts.map((event) => (
          <EventLine key={event.id} event={event} right={<Chip onClick={() => onOpenEvent(event)}>{t("details")}</Chip>} />
        ))}
      </Card>
    );
  }

  if (answer.kind === "availability") {
    return (
      <Card>
        <Label>{t("shareFreeTitle")}</Label>
        {answer.free.length ? (
          <ul className="flex flex-col gap-1">
            {answer.free.map(({ date: day, windows }) => (
              <li key={day.format("YYYY-MM-DD")} className="text-[12.5px] leading-snug">
                <b className="font-semibold text-gray-900 dark:text-slate-50">{date(day)}</b>{" "}
                <span className="text-gray-600 dark:text-slate-300">{windows.map((window) => `${time(window.start)} – ${time(window.end)}`).join(", ")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-gray-600 dark:text-slate-300">{t("shareFreeNone")}</p>
        )}
        {answer.free.length > 0 && <CopyFreeTimesButton days={answer.free} wide />}
        <p className="text-[11px] text-gray-400 dark:text-slate-500">{t("askOnlyYourCalendars")}</p>
      </Card>
    );
  }

  if (answer.kind === "free_time" || answer.kind === "count") {
    const longest = answer.longest.map((window) => `${time(window.start)} – ${time(window.end)}`);
    return (
      <Card>
        <Label>{`${date(dayjs(answer.date))} · ${t("askWorkingHours")} ${time(answer.from)} – ${time(answer.to)}`}</Label>
        <div className="grid grid-cols-3 gap-2">
          {[
            [String(answer.count), t("askMeetings")],
            [formatDurationShort(answer.busyMinutes), t("askInMeetings")],
            [formatDurationShort(answer.freeMinutes), t("askFree")],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-gray-200 px-2.5 py-2 dark:border-slate-700/60">
              <b className="block text-[17px] tabular-nums text-gray-900 dark:text-slate-50">{value}</b>
              <span className="text-[11px] text-gray-500 dark:text-slate-400">{label}</span>
            </div>
          ))}
        </div>
        {longest.length > 0 && (
          <>
            <Label>{t("askLongestFree")}</Label>
            <div className="flex flex-wrap gap-1.5">
              {longest.map((text) => (
                <Chip key={text} onClick={() => onFollowUp(fill(t("askFollowBlock"), { time: text, date: answer.date }))}>
                  {text}
                </Chip>
              ))}
            </div>
          </>
        )}
        {answer.free?.length > 0 && <CopyFreeTimesButton days={answer.free} />}
      </Card>
    );
  }

  if (answer.kind === "conflicts") {
    return (
      <Card>
        <p className="text-[14px] font-semibold text-gray-900 dark:text-slate-50">
          {answer.pairs.length ? countText(t, "askOneOverlap", "askNOverlaps", answer.pairs.length) : t("askNoOverlaps")}
        </p>
        {answer.pairs.map(([a, b]) => (
          <div key={`${a.id}-${b.id}`} className="flex flex-col gap-1.5 rounded-xl border border-gray-200 p-2 dark:border-slate-700/60">
            <EventLine event={a} />
            <EventLine event={b} />
          </div>
        ))}
      </Card>
    );
  }

  if (answer.kind === "attendees") {
    const people = (answer.event?.attendees || []).filter((attendee) => !attendee.resource);
    const guests = people.filter((person) => !person.self);
    const counts = people.reduce((acc, person) => ({ ...acc, [person.responseStatus || "needsAction"]: (acc[person.responseStatus || "needsAction"] || 0) + 1 }), {});
    // Who set it up, when that's someone else (a colleague, or a service
    // like a booking site that sends the invite).
    const organizer = answer.event?.organizer;
    const organizerName = organizer && !organizer.self ? organizer.displayName || organizer.email : null;
    return (
      <Card>
        <EventLine event={answer.event} />
        {organizerName && (
          <p className="text-[12.5px] text-gray-600 dark:text-slate-300">{fill(t("askOrganizedBy"), { name: organizerName })}</p>
        )}
        {/* Only you (or nobody) on the list: say so, rather than "1 yes · You". */}
        {!guests.length ? (
          <p className="text-[12.5px] text-gray-600 dark:text-slate-300">{people.length ? t("askNoOtherGuests") : t("askNoGuestList")}</p>
        ) : (
          <p className="text-[12.5px] text-gray-600 dark:text-slate-300">
            {["accepted", "tentative", "declined", "needsAction"]
              .filter((status) => counts[status])
              .map((status) => `${counts[status]} ${t(RESPONSE_KEYS[status]).toLowerCase()}`)
              .join(" · ")}
          </p>
        )}
        {guests.length > 0 && (
        <div className="flex flex-col gap-1">
          {people.map((person) => (
            <div key={person.email} className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="min-w-0 truncate text-gray-800 dark:text-slate-100">
                {person.self ? t("you") : person.displayName || person.email}
                {person.optional ? ` · ${t("askOptional")}` : ""}
              </span>
              <span className="shrink-0 text-gray-500 dark:text-slate-400">{t(RESPONSE_KEYS[person.responseStatus || "needsAction"])}</span>
            </div>
          ))}
        </div>
        )}
      </Card>
    );
  }

  // due_tasks
  return (
    <Card>
      <p className="text-[14px] font-semibold text-gray-900 dark:text-slate-50">
        {answer.tasks.length ? fill(t("askTasksDue"), { n: answer.tasks.length, overdue: answer.overdue }) : t("askNoTasksDue")}
      </p>
      {answer.tasks.slice(0, 8).map((task) => (
        <div key={task.key} className="flex items-center justify-between gap-2 text-[12.5px]">
          <span className="min-w-0 truncate text-gray-800 dark:text-slate-100">{task.title}</span>
          <span className={`shrink-0 ${task.dueDate < answer.date ? "text-red-600 dark:text-red-300" : "text-gray-500 dark:text-slate-400"}`}>
            {date(dayjs(task.dueDate))}
          </span>
        </div>
      ))}
    </Card>
  );
};
