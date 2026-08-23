import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import FileIcon from "../../../assets/icons/FileIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import OrganizerIcon from "../../../assets/icons/OrganizerIcon";
import {
  DESCRIPTION_FILTER_OPTIONS,
  EVENT_STATUS_FILTER_OPTIONS,
  FILETYPE_FILTER_OPTIONS,
  ORGANIZER_FILTER_OPTIONS,
  RSVP_STATUS_FILTER_OPTIONS,
  SIZE_FILTER_OPTIONS,
} from "../searchUtils";
import { findOptionLabel } from "./filterPanelConstants";
import {
  DESCRIPTION_ICONS,
  EVENT_STATUS_ICONS,
  FILETYPE_ICONS,
  ORGANIZER_ICONS,
  RSVP_STATUS_ICONS,
  SIZE_ICONS,
} from "./filterPanelIcons";

// Row builders for the People, Status, and More tabs — see
// reviewRowBuildersTimeMeeting.js for Time/Meeting, and useReviewRows for
// how these combine.

export const buildOrganizerRow = (organizerChip, t) =>
  organizerChip && {
    key: "organizer",
    tabId: "people",
    Icon: ORGANIZER_ICONS[organizerChip.value]?.Icon || OrganizerIcon,
    label: t("hostedByLabel"),
    value: findOptionLabel(ORGANIZER_FILTER_OPTIONS, organizerChip.value, t),
  };

export const buildAttendeeRow = (attendeeChip, t) =>
  attendeeChip && {
    key: "attendee",
    tabId: "people",
    Icon: AttendeeOutlineIcon,
    label: t("attendeeFilterLabel"),
    value: attendeeChip.value,
  };

export const buildFromRow = (fromChip, t) =>
  fromChip && {
    key: "from",
    tabId: "people",
    Icon: OrganizerIcon,
    label: t("organizerFilterLabel"),
    value: fromChip.value,
  };

export const buildSizeRow = (sizeChip, t) =>
  sizeChip && {
    key: "size",
    tabId: "people",
    Icon: SIZE_ICONS[sizeChip.value]?.Icon || AttendeeOutlineIcon,
    label: t("reviewLabelParticipants"),
    value: findOptionLabel(SIZE_FILTER_OPTIONS, sizeChip.value, t),
  };

export const buildExternalRow = (externalChip, t) =>
  externalChip && {
    key: "external",
    tabId: "people",
    Icon: GlobeOutlineIcon,
    label: t("externalAttendees"),
    value: t("reviewFilterOn"),
  };

export const buildRsvpRow = (rsvpChip, t) =>
  rsvpChip && {
    key: "rsvp",
    tabId: "status",
    Icon: RSVP_STATUS_ICONS[rsvpChip.value]?.Icon || CheckedRoundedIcon,
    label: t("reviewLabelRsvp"),
    value: findOptionLabel(RSVP_STATUS_FILTER_OPTIONS, rsvpChip.value, t),
  };

export const buildStatusRow = (statusChip, t) =>
  statusChip && {
    key: "status",
    tabId: "status",
    Icon: EVENT_STATUS_ICONS[statusChip.value]?.Icon || CheckedRoundedIcon,
    label: t("eventStatusLabel"),
    value: findOptionLabel(EVENT_STATUS_FILTER_OPTIONS, statusChip.value, t),
  };

export const buildDescriptionRow = (descriptionChip, t) =>
  descriptionChip && {
    key: "description",
    tabId: "more",
    Icon: DESCRIPTION_ICONS[descriptionChip.value]?.Icon || FileIcon,
    label: t("descriptionLabel"),
    value: findOptionLabel(DESCRIPTION_FILTER_OPTIONS, descriptionChip.value, t),
  };

export const buildFiletypeRow = (filetypeChip, t) =>
  filetypeChip && {
    key: "filetype",
    tabId: "more",
    Icon: FILETYPE_ICONS[filetypeChip.value]?.Icon || FileIcon,
    label: t("attachmentTypeLabel"),
    value: findOptionLabel(FILETYPE_FILTER_OPTIONS, filetypeChip.value, t),
  };

export const buildCalendarsRow = (selectedCalendarKeys, t) =>
  selectedCalendarKeys !== null && {
    key: "calendars",
    tabId: "more",
    Icon: CalendarIcon,
    label: t("calendarsFilterLabel"),
    value: `${selectedCalendarKeys.size}`,
  };
