import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { AnimatePresence, motion } from "framer-motion";

import CalendarIcon from "../../../assets/icons/CalendarIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import MapIcon from "../../../assets/icons/MapIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import RepeatIcon from "../../../assets/icons/RepeatIcon";
import SparkleIcon from "../../../assets/icons/SparkleIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import Tab from "../../CalendarEvents/CalendarTabSection/Tab";
import { useCreateEvent } from "../CreateEventContext";
import {
  formatConflictTitles,
  formatDate,
  formatTime,
  formatTimeZone,
} from "../formatters";
import { fill, getRepeatLabel } from "../repeatLabels";
import { findConflicts, getFormInterval } from "../useDayAgenda";
import {
  FieldButton,
  IosSwitch,
  LinkButton,
  PrimaryButton,
  Row,
  RowIcon,
  SecondaryButton,
  SheetBody,
  SheetFooter,
  SheetHeader,
  Stack,
} from "../parts/ui";
import CollapsibleCard from "../parts/CollapsibleCard";
import DateChipPicker from "../parts/DateChipPicker";
import DescriptionSection from "../sections/DescriptionSection";
import GuestsSection from "../sections/GuestsSection";
import MeetSection from "../sections/MeetSection";
import NotificationSection from "../sections/NotificationSection";
import TimeField from "../parts/TimeField";
import useAccentClasses from "../parts/useAccentClasses";

const ICON = { width: 15, height: 15 };
const BOX =
  "rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800";

const SectionTitle = ({ children }) => (
  <p className="pb-1 text-[13px] font-semibold text-gray-900 dark:text-slate-50">
    {children}
  </p>
);

const TitleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 6V4.5h14V6M12 4.5V20M9 20h6" />
  </svg>
);

const InfoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.25" />
    <path d="M12 11v5.5M12 7.75v.01" />
  </svg>
);

// One Start/End block: its date field with the time field beside it (the date
// alone, full width, for an all-day event).
const DateTimeBlock = ({ label, field }) => {
  const { form } = useCreateEvent();

  return (
    <div>
      <SectionTitle>{label}</SectionTitle>
      <div
        className={`grid gap-1.5 ${
          form.allDay ? "grid-cols-1" : "grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
        }`}
      >
        <DateChipPicker field={field} ariaLabel={`${label} date`} compact={!form.allDay} />
        {!form.allDay && <TimeField field={field} ariaLabel={`${label} time`} compact />}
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

  const titleRef = useRef(null);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  // Held at the end of the scrolling body while a card folds (see CollapsibleCard).
  const spacerRef = useRef(null);

  // autoFocus covers the first paint; this catches it landing while the sheet
  // is still sliding in, or the panel not having focus yet.
  useEffect(() => {
    const el = titleRef.current;
    const timer = setTimeout(() => {
      // Only if focus is still outside the sheet, so it never pulls the
      // cursor back from a field the user has already moved on to.
      if (el && !el.closest('[role="dialog"]')?.contains(document.activeElement)) {
        el.focus({ preventScroll: true });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, []);

  // Grow the title box to fit its wrapped lines.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title]);

  const calendar = calendars.find(({ id }) => id === form.calendarId);
  const conflicts =
    form.allDay || formError ? [] : findConflicts(agenda, getFormInterval(form));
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

        {/* The title is the first thing to fill in, so it takes focus when the
            sheet opens and the whole box lights up in the accent color while
            it has it. A label, so a click anywhere in the box lands in it. */}
        <label
          onFocus={() => setIsTitleFocused(true)}
          onBlur={() => setIsTitleFocused(false)}
          className={`flex cursor-text items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
            isTitleFocused
              ? `${accent.tint} ${accent.border}`
              : "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800"
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-[19px] w-4 shrink-0 items-center justify-center transition-colors ${
              isTitleFocused ? accent.text : "text-gray-500 dark:text-slate-400"
            }`}
          >
            <TitleIcon />
          </span>
          <span className="min-w-0 flex-1">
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
                <motion.span
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="block overflow-hidden"
                >
                  <span className="block text-[11px] text-gray-400 dark:text-slate-500">
                    {t("titleHint")}
                  </span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </label>

        <Row
          boxed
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

        <CollapsibleCard
          badge
          defaultOpen
          icon={<CalendarIcon width={18} height={18} />}
          title={t("dateAndTime")}
          subtitle={t("dateAndTimeHint")}
          foldedSubtitle={getScheduleSummary(form, language, timeFormat)}
          spacerRef={spacerRef}
        >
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
            <LinkButton icon={<SparkleIcon width={14} height={14} />} onClick={() => go("schedule")}>
              {t("findATime")}
            </LinkButton>
          )}

          <div className="space-y-2.5 border-t border-gray-200 pt-2.5 dark:border-slate-700">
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
        </CollapsibleCard>

        <h3 className="pt-1 text-[14px] font-semibold text-gray-900 dark:text-slate-50">
          {t("additionalDetails")}
        </h3>
        <Stack>
          <MeetSection />
          <GuestsSection spacerRef={spacerRef} />
          <NotificationSection spacerRef={spacerRef} />
          <DescriptionSection spacerRef={spacerRef} />
        </Stack>

        {/* Holds the body's height up while a card folds. */}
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
