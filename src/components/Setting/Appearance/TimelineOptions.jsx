import { useMemo } from "react";

import KeyboardIcon from "../../../assets/icons/KeyboardIcon";
import useTimelinePrefs from "../../../hooks/useTimelinePrefs";
import useTimelineView from "../../../hooks/useTimelineView";
import useTimeFormat from "../../../hooks/useTimeFormat";
import { useTranslation } from "../../../i18n";
import { formatDurationShort, formatEventDateTime } from "../../../utils/timeFormat";
import { SECOND_ZONE_OPTIONS, zoneCity, zoneOffset } from "../../../utils/secondTimeZone";
import Select from "../../common/Select";
import Switch from "../../common/Switch";
import {
  BUFFER_OPTIONS,
  DAY_OPTIONS,
  updateTimelinePrefs,
  ZOOM_LEVELS,
} from "./timelinePrefs";

const DAY_LABEL_KEYS = { 1: "oneDay", 2: "twoDays", 3: "threeDays" };

const ZOOM_LABEL_KEYS = {
  compact: "zoomCompact",
  normal: "zoomDefault",
  comfortable: "zoomComfortable",
};

const RowText = ({ title, description }) => (
  <div className="min-w-0">
    <h2 className="text-sm font-normal text-gray-900 dark:text-slate-50">{title}</h2>
    <p className="text-xs text-gray-500 dark:text-slate-400">{description}</p>
  </div>
);

// A setting row: title and description on the left, its control on the right.
const Row = ({ title, description, children }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0 flex-1">
      <RowText title={title} description={description} />
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

// The timeline's own options, listed under the Timeline view switch (and
// only while it's on): zoom, how many days, working hours, buffers, colors,
// then the timeline's keyboard shortcuts. Each is a row of its own in the
// settings section, with the section's dividers between them.
const TimelineOptions = () => {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
  const prefs = useTimelinePrefs();
  const isTimelineView = useTimelineView();

  const hourOptions = useMemo(
    () =>
      Array.from({ length: 25 }, (_, hour) => ({
        value: hour,
        label:
          hour === 24
            ? t("midnight")
            : formatEventDateTime(new Date(2000, 0, 1, hour), timeFormat).time,
      })),
    [t, timeFormat],
  );

  // Today's offset beside each city, so it's clear which is which.
  const secondZoneOptions = useMemo(
    () => [
      { value: "", label: t("secondTimeZoneOff") },
      ...SECOND_ZONE_OPTIONS.map((zone) => ({ value: zone, label: `${zoneCity(zone)} (${zoneOffset(zone)})` })),
    ],
    [t],
  );

  if (!isTimelineView) return null;

  const { workingHours } = prefs;

  return (
    <>
      <Row title={t("hourHeight")} description={t("hourHeightDescription")}>
        <Select
          className="w-[128px]"
          value={prefs.zoom}
          label={t("hourHeight")}
          options={ZOOM_LEVELS.map((zoom) => ({ value: zoom, label: t(ZOOM_LABEL_KEYS[zoom]) }))}
          onChange={(zoom) => updateTimelinePrefs({ zoom })}
        />
      </Row>

      <Row title={t("daysShown")} description={t("daysShownDescription")}>
        <Select
          className="w-[128px]"
          value={prefs.days}
          label={t("daysShown")}
          options={DAY_OPTIONS.map((days) => ({
            value: days,
            label: t(DAY_LABEL_KEYS[days]),
          }))}
          onChange={(days) => updateTimelinePrefs({ days })}
        />
      </Row>

      {/* The switch at the top right, the hours under it — beside the text
          where there's room, on a line of their own where there isn't. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2">
        <div className="min-[420px]:row-span-2">
          <RowText title={t("workingHours")} description={t("workingHoursDescription")} />
        </div>
        <div className="justify-self-end">
          <Switch
            id="timeline_working_hours"
            checked={workingHours.enabled}
            onChange={() =>
              updateTimelinePrefs({ workingHours: { enabled: !workingHours.enabled } })
            }
          />
        </div>
        {workingHours.enabled && (
          <div className="col-span-2 flex items-center justify-end gap-1.5 min-[420px]:col-span-1 min-[420px]:col-start-2">
            <Select
              className="w-[104px]"
              value={workingHours.start}
              label={t("workingHoursFrom")}
              options={hourOptions.slice(0, workingHours.end)}
              onChange={(start) => updateTimelinePrefs({ workingHours: { start } })}
            />
            <span className="text-xs text-gray-400 dark:text-slate-500">–</span>
            <Select
              className="w-[104px]"
              value={workingHours.end}
              label={t("workingHoursTo")}
              options={hourOptions.slice(workingHours.start + 1)}
              onChange={(end) => updateTimelinePrefs({ workingHours: { end } })}
            />
          </div>
        )}
      </div>

      <Row title={t("bufferBeforeMeetings")} description={t("bufferBeforeMeetingsDescription")}>
        <Select
          className="w-[104px]"
          value={prefs.bufferMinutes}
          label={t("bufferBeforeMeetings")}
          options={BUFFER_OPTIONS.map((minutes) => ({
            value: minutes,
            label: minutes ? formatDurationShort(minutes) : t("bufferOff"),
          }))}
          onChange={(bufferMinutes) => updateTimelinePrefs({ bufferMinutes })}
        />
      </Row>

      <Row title={t("secondTimeZone")} description={t("secondTimeZoneDescription")}>
        <Select
          className="w-[168px]"
          value={prefs.secondZone}
          label={t("secondTimeZone")}
          options={secondZoneOptions}
          onChange={(secondZone) => updateTimelinePrefs({ secondZone })}
        />
      </Row>

      <Row title={t("colorEventsBy")} description={t("colorEventsByDescription")}>
        <Select
          className="w-[104px]"
          value={prefs.colorBy}
          label={t("colorEventsBy")}
          options={[
            { value: "event", label: t("colorByEvent") },
            { value: "calendar", label: t("colorByCalendar") },
          ]}
          onChange={(colorBy) => updateTimelinePrefs({ colorBy })}
        />
      </Row>

      <div>
        <div className="flex items-start gap-2.5 rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-slate-800/60">
          <KeyboardIcon className="mt-px h-4 w-4 shrink-0 text-gray-400 dark:text-slate-500" />
          <p className="text-[11px] leading-relaxed text-gray-500 dark:text-slate-400">
            {t("timelineTips")}
          </p>
        </div>
      </div>
    </>
  );
};

export default TimelineOptions;
