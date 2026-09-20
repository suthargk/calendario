import { useLayoutEffect, useRef, useState } from "react";

import { animate, AnimatePresence, motion } from "framer-motion";

import CalendarIcon from "../../../assets/icons/CalendarIcon";
import FileIcon from "../../../assets/icons/FileIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import MapIcon from "../../../assets/icons/MapIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import SparkleIcon from "../../../assets/icons/SparkleIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import Tab from "../../CalendarEvents/CalendarTabSection/Tab";
import { htmlToPlainText } from "../../../utils/sanitizeEventDescription";
import { useCreateEvent } from "../CreateEventContext";
import {
  formatConflictTitles,
  formatDate,
  formatTime,
  formatTimeZone,
} from "../formatters";
import { formatReminder } from "../reminderUtils";
import { fill, getRepeatLabel } from "../repeatLabels";
import { findConflicts, getFormInterval } from "../useDayAgenda";
import {
  FieldButton,
  IosSwitch,
  PrimaryButton,
  Row,
  RowIcon,
  SecondaryButton,
  SheetBody,
  SheetFooter,
  SheetHeader,
  Stack,
  ToggleRow,
} from "../parts/ui";
import DateChipPicker from "../parts/DateChipPicker";
import TimeField from "../parts/TimeField";
import useAccentClasses from "../parts/useAccentClasses";

const ICON = { width: 15, height: 15 };
const BOX =
  "rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";

const SCHEDULE_TRANSITION = { duration: 0.25, ease: "easeInOut" };

const getScrollParent = (node) => {
  for (let el = node?.parentElement; el; el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
};

const SectionTitle = ({ children }) => (
  <p className="pb-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">
    {children}
  </p>
);

const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.25" />
    <path d="M12 11v5.5M12 7.75v.01" />
  </svg>
);

// One Start/End block: its date field with the time field under it.
const DateTimeBlock = ({ label, field }) => {
  const { form } = useCreateEvent();

  return (
    <div>
      <SectionTitle>{label}</SectionTitle>
      <div className="space-y-1">
        <DateChipPicker field={field} ariaLabel={`${label} date`} />
        {!form.allDay && <TimeField field={field} ariaLabel={`${label} time`} />}
      </div>
    </div>
  );
};

// "Sep 20, 11:00 PM – Sep 21, 12:00 AM", shown while the section is folded.
const getScheduleSummary = (form, language, timeFormat) => {
  const day = (date) => formatDate(date, language, { withYear: false });
  const time = (value) => formatTime(value, language, timeFormat);

  if (form.allDay) {
    return form.startDate === form.endDate
      ? day(form.startDate)
      : `${day(form.startDate)} – ${day(form.endDate)}`;
  }
  if (form.startDate === form.endDate) {
    return `${day(form.startDate)}, ${time(form.startTime)} – ${time(form.endTime)}`;
  }
  return `${day(form.startDate)}, ${time(form.startTime)} – ${day(form.endDate)}, ${time(form.endTime)}`;
};

const getGuestsValue = (guests, t) => {
  if (!guests.length) return null;
  return guests.length === 1 ? guests[0] : fill(t("guestsCount"), { n: guests.length });
};

const getRemindersValue = (reminders, t) => {
  if (reminders === null) return t("reminderDefault");
  if (!reminders.length) return t("reminderNone");
  return reminders.length === 1
    ? formatReminder(reminders[0].minutes, t)
    : fill(t("remindersCount"), { n: reminders.length });
};

const MainView = () => {
  const accent = useAccentClasses();
  const {
    form,
    setField,
    go,
    t,
    language,
    timeFormat,
    calendars,
    agenda,
    formError,
    requestClose,
    submit,
    isSubmitting,
    submitError,
  } = useCreateEvent();

  const [isScheduleOpen, setIsScheduleOpen] = useState(true);
  const titleRef = useRef(null);
  const scheduleButtonRef = useRef(null);
  const scheduleContentRef = useRef(null);
  const spacerRef = useRef(null);

  // Grow the title box to fit its wrapped lines.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title]);

  // Folding shrinks the scrolling body, and the browser answers by snapping
  // the scroll position up to the new, shorter end — which throws the header
  // down the screen in a single frame. So the body's height is held up by a
  // spacer that grows as the section shrinks, while the scroll position glides
  // to where it will end up; the spacer is gone by the time it matters.
  const toggleSchedule = () => {
    if (!isScheduleOpen) {
      setIsScheduleOpen(true);
      return;
    }

    const body = getScrollParent(scheduleButtonRef.current);
    const content = scheduleContentRef.current;
    const spacer = spacerRef.current;
    setIsScheduleOpen(false);
    if (!body || !content || !spacer) return;

    const removed = content.offsetHeight;
    const from = body.scrollTop;
    const to = Math.min(
      from,
      Math.max(0, body.scrollHeight - removed - body.clientHeight),
    );
    animate(0, 1, {
      ...SCHEDULE_TRANSITION,
      onUpdate: (progress) => {
        spacer.style.height = `${removed * progress}px`;
        body.scrollTop = from + (to - from) * progress;
      },
      onComplete: () => {
        spacer.style.height = "0px";
      },
    });
  };
  const calendar = calendars.find(({ id }) => id === form.calendarId);
  const conflicts =
    form.allDay || formError ? [] : findConflicts(agenda, getFormInterval(form));
  const descriptionPreview = htmlToPlainText(form.description);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.location.trim())}`;

  return (
    <>
      <SheetHeader
        title={t("createEvent")}
        onClose={requestClose}
        closeLabel={t("close")}
      />

      <SheetBody className="space-y-2">
        {/* The same tab strip Settings uses. Task is shown but disabled:
            tasks are a separate Google API this extension has no access to. */}
        <div
          role="tablist"
          aria-label={t("eventOrTask")}
          className="mx-auto flex h-8 w-full rounded-lg bg-gray-50 p-[3px] shadow-inner dark:bg-slate-700"
        >
          <Tab
            id={1}
            label={t("eventTab")}
            value="Event"
            className="px-5"
            handleTab={() => {}}
            tabActive="Event"
            layoutId="create_event_type"
          />
          <Tab
            id={2}
            label={t("taskTab")}
            value="Task"
            className="px-5"
            handleTab={() => {}}
            tabActive="Event"
            layoutId="create_event_type"
            disabled
            title={t("taskSoon")}
          />
        </div>

        <div className={`${BOX} px-3 py-2`}>
          {/* A textarea so a long title wraps onto new lines rather than
              scrolling sideways; it stays a one-line title otherwise —
              Enter is ignored and pasted line breaks become spaces. */}
          <textarea
            ref={titleRef}
            autoFocus
            rows={1}
            value={form.title}
            onChange={(e) => setField({ title: e.target.value.replace(/\s*\n\s*/g, " ") })}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            placeholder={t("addTitle")}
            aria-label={t("addTitle")}
            className="block w-full resize-none overflow-hidden break-words bg-transparent text-[14px] font-medium leading-snug text-gray-900 outline-none placeholder:font-normal placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
          />
          {/* The hint folds away as you type, so the box eases shorter
              instead of snapping. */}
          <AnimatePresence initial={false}>
            {!form.title && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <p className="text-[11px] text-gray-400 dark:text-slate-500">
                  {t("titleHint")}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Row
          boxed
          highlighted
          leading={
            <span className="flex items-center gap-2">
              <span className={accent.text}>
                <CalendarIcon {...ICON} />
              </span>
              <GoogleIcon width={20} height={20} />
            </span>
          }
          label={
            calendar?.primary
              ? t("googleCalendar")
              : calendar?.summary || t("createEventNoCalendar")
          }
          subtitle={calendar?.id}
          onClick={() => go("calendar")}
          chevron={calendars.length > 1 ? "right" : false}
          disabled={calendars.length < 2}
        />

        <div className={`${BOX} flex items-center`}>
          <label className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2.5 px-3">
            <RowIcon>
              <MapPinIcon {...ICON} />
            </RowIcon>
            <input
              value={form.location}
              onChange={(e) => setField({ location: e.target.value })}
              placeholder={t("addLocation")}
              aria-label={t("addLocation")}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
            />
          </label>
          <a
            href={form.location.trim() ? mapsUrl : undefined}
            target="_blank"
            rel="noreferrer"
            aria-label={t("openInMaps")}
            aria-disabled={!form.location.trim()}
            className={`flex h-9 w-10 shrink-0 items-center justify-center border-l border-gray-200 text-gray-500 dark:border-slate-700 dark:text-slate-400 ${
              form.location.trim() ? `hover:${accent.text}` : "pointer-events-none opacity-40"
            }`}
          >
            <MapIcon {...ICON} />
          </a>
        </div>

        <div className={`${BOX} overflow-hidden`}>
          <button
            ref={scheduleButtonRef}
            type="button"
            aria-expanded={isScheduleOpen}
            onClick={toggleSchedule}
            className={`flex w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus}`}
          >
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent.soft} ${accent.text}`}
            >
              <CalendarIcon width={18} height={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-gray-900 dark:text-slate-50">
                {t("dateAndTime")}
              </span>
              <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                {isScheduleOpen
                  ? t("dateAndTimeHint")
                  : getScheduleSummary(form, language, timeFormat)}
              </span>
            </span>
            <DownChevronIcon
              width={16}
              height={16}
              className={`shrink-0 text-gray-500 transition-transform duration-200 dark:text-slate-400 ${
                isScheduleOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {isScheduleOpen && (
              <motion.div
                ref={scheduleContentRef}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SCHEDULE_TRANSITION}
                className="overflow-hidden"
              >
                <div className="space-y-2.5 border-t border-gray-200 px-3 pb-3 pt-2.5 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">
                      {t("allDay")}
                    </span>
                    <IosSwitch
                      label={t("allDay")}
                      checked={form.allDay}
                      onChange={(allDay) => setField({ allDay })}
                    />
                  </div>

                  <DateTimeBlock label={t("starts")} field="start" />
                  <DateTimeBlock label={t("ends")} field="end" />

                  {conflicts.length > 0 && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">
                      {fill(t("conflictsWith"), { title: formatConflictTitles(conflicts, t) })}
                    </p>
                  )}
                  {!form.allDay && (
                    <button
                      type="button"
                      onClick={() => go("schedule")}
                      className={`flex items-center gap-1.5 text-[11px] font-semibold ${accent.text} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus}`}
                    >
                      <SparkleIcon width={14} height={14} />
                      {t("findATime")}
                    </button>
                  )}

                  <div>
                    <SectionTitle>{t("repeat")}</SectionTitle>
                    <FieldButton
                      icon={<RepeatIcon {...ICON} />}
                      chevron="right"
                      onClick={() => go("repeat")}
                    >
                      {getRepeatLabel(form.repeat, form.startDate, t, language)}
                    </FieldButton>
                  </div>

                  {!form.allDay && (
                    <div>
                      <SectionTitle>{t("timeZone")}</SectionTitle>
                      <FieldButton
                        icon={<GlobeOutlineIcon {...ICON} />}
                        onClick={() => go("timezone")}
                      >
                        {formatTimeZone(form.timeZone, language)}
                      </FieldButton>
                      <p className={`mt-2.5 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] text-gray-700 dark:text-slate-300 ${accent.tint}`}>
                        <span className={`shrink-0 ${accent.text}`}>
                          <InfoIcon />
                        </span>
                        {t("timeZoneNote")}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <Stack>
          <ToggleRow
            boxed
            icon={<VideoCameraOutlineIcon {...ICON} />}
            iconTone="accent"
            label={t("addGoogleMeet")}
            checked={form.addMeet}
            onChange={(addMeet) => setField({ addMeet })}
          />
          <Row
            boxed
            icon={<AttendeeOutlineIcon {...ICON} />}
            label={t("addGuests")}
            value={getGuestsValue(form.guests, t)}
            chevron={false}
            onClick={() => go("guests")}
          />
          <Row
            boxed
            icon={<BellOutlineIcon {...ICON} />}
            label={t("addNotification")}
            value={getRemindersValue(form.reminders, t)}
            chevron={false}
            onClick={() => go("notification")}
          />
          <Row
            boxed
            icon={<FileIcon {...ICON} />}
            label={t("addDescription")}
            value={descriptionPreview}
            chevron={false}
            onClick={() => go("description")}
          />
        </Stack>

        {/* Holds the body's height up while the date & time section folds. */}
        <div ref={spacerRef} aria-hidden="true" style={{ height: 0 }} className="!mt-0" />
      </SheetBody>

      {/* Outside the scrolling body so an error is never off-screen. */}
      {(formError || submitError) && (
        <p
          role="alert"
          className="mx-3.5 mb-1 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-600 dark:bg-red-500/10 dark:text-red-400"
        >
          {submitError ? submitError.message || t(submitError.key) : t(formError)}
        </p>
      )}

      <SheetFooter>
        <SecondaryButton onClick={requestClose}>{t("cancel")}</SecondaryButton>
        <PrimaryButton onClick={submit} disabled={Boolean(formError) || isSubmitting}>
          {isSubmitting && <SpinnerIcon width={13} height={13} className="text-white" />}
          {t("createEvent")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default MainView;
