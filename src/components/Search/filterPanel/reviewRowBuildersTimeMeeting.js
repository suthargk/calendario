import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import OrganizerIcon from "../../../assets/icons/OrganizerIcon";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";
import {
  DATE_FILTER_OPTIONS,
  DURATION_FILTER_OPTIONS,
  EVENT_TYPE_FILTER_OPTIONS,
  LOCATION_FILTER_OPTIONS,
  parseCustomDateRangeValue,
  PAST_DATE_FILTER_OPTIONS,
  RECURRING_FILTER_OPTIONS,
  TIME_OF_DAY_FILTER_OPTIONS,
  VIDEO_PLATFORM_FILTER_OPTIONS,
} from "../searchUtils";
import { findOptionLabel } from "./filterPanelConstants";
import {
  DATE_RANGE_ICONS,
  DURATION_ICONS,
  EVENT_TYPE_ICONS,
  LOCATION_ICONS,
  PAST_DATE_ICONS,
  PLATFORM_ICONS,
  RECURRING_ICONS,
  TIME_OF_DAY_ICONS,
} from "./filterPanelIcons";

// Row builders for the Time and Meeting tabs — see reviewRowBuildersOther.js
// for People/Status/More, and useReviewRows for how these combine. Each
// returns null when its chip isn't active, or a
// { key, tabId, Icon, label, value } row for the Review tab otherwise.

export const buildWhenRow = (whenChip, t) => {
  if (!whenChip) return null;
  const customRange = parseCustomDateRangeValue(whenChip.value);
  return {
    key: "when",
    tabId: "time",
    Icon:
      (DATE_RANGE_ICONS[whenChip.value] || PAST_DATE_ICONS[whenChip.value] || DATE_RANGE_ICONS.today)
        .Icon,
    label: t("reviewLabelDate"),
    value: customRange
      ? `${customRange.from} – ${customRange.to}`
      : findOptionLabel([...DATE_FILTER_OPTIONS, ...PAST_DATE_FILTER_OPTIONS], whenChip.value, t),
  };
};

export const buildTimeOfDayRow = (timeChip, t) => {
  if (!timeChip) return null;
  const option = TIME_OF_DAY_FILTER_OPTIONS.find((o) => o.id === timeChip.value);
  return {
    key: "time",
    tabId: "time",
    Icon: TIME_OF_DAY_ICONS[timeChip.value]?.Icon || TimeClockOutlinedIcon,
    label: t("timeOfDay"),
    value: option ? `${t(option.labelKey)} (${t(option.helperKey)})` : timeChip.value,
  };
};

export const buildDurationRow = (durationChip, t) =>
  durationChip && {
    key: "duration",
    tabId: "time",
    Icon: DURATION_ICONS[durationChip.value]?.Icon || TimeClockOutlinedIcon,
    label: t("durationLabel"),
    value: findOptionLabel(DURATION_FILTER_OPTIONS, durationChip.value, t),
  };

export const buildPlatformRow = (platformChip, t) =>
  platformChip && {
    key: "platform",
    tabId: "meeting",
    Icon: PLATFORM_ICONS[platformChip.value]?.Icon || VideoCameraOutlineIcon,
    label: t("platformLabel"),
    value: findOptionLabel(VIDEO_PLATFORM_FILTER_OPTIONS, platformChip.value, t),
  };

export const buildLocationRow = (locationChip, t) =>
  locationChip && {
    key: "location",
    tabId: "meeting",
    Icon: LOCATION_ICONS[locationChip.value]?.Icon || MapPinIcon,
    label: t("locationLabel"),
    value: findOptionLabel(LOCATION_FILTER_OPTIONS, locationChip.value, t),
  };

export const buildHasRow = (hasChip, t) =>
  hasChip && {
    key: "has",
    tabId: "meeting",
    Icon: EVENT_TYPE_ICONS[hasChip.value]?.Icon || VideoCameraOutlineIcon,
    label: t("eventType"),
    value: findOptionLabel(EVENT_TYPE_FILTER_OPTIONS, hasChip.value, t),
  };

export const buildRecurringRow = (recurringChip, t) =>
  recurringChip && {
    key: "recurring",
    tabId: "meeting",
    Icon: RECURRING_ICONS[recurringChip.value]?.Icon || RefreshIcon,
    label: t("recurringLabel"),
    value: findOptionLabel(RECURRING_FILTER_OPTIONS, recurringChip.value, t),
  };

export const buildConflictsRow = (conflictsChip, t) =>
  conflictsChip && {
    key: "conflicts",
    tabId: "meeting",
    Icon: AlertCircleIcon,
    label: t("conflicts"),
    value: t("reviewFilterOn"),
  };

export const buildAwaitingRow = (awaitingChip, t) =>
  awaitingChip && {
    key: "awaiting",
    tabId: "meeting",
    Icon: OrganizerIcon,
    label: t("awaitingResponses"),
    value: t("reviewFilterOn"),
  };
