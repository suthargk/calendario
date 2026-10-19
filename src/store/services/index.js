import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

// This module used to be one large file; it's now split by concern (see the
// individual files below) but re-exported from here so every existing
// `from ".../store/services"` import keeps working unchanged.
export { fetchCalendarList, setCalendarEnabled } from './calendarList';
export { deleteEvent, deleteFollowingEvents, fetchGoogleEventById, respondToEvent } from './eventMutations';
export { fetchEvents } from './eventFetch';
export { createGoogleEvent } from './googleEventCreate';
export { createOutlookEvent } from './outlookEventCreate';
export { deleteOutlookEventAttachments, fetchEventForEdit, updateGoogleEvent, updateOutlookEvent } from './eventUpdate';
export { uploadFilesToDrive } from './googleDriveUpload';
export { addOutlookEventAttachments } from './outlookAttachments';
export { isPlacesConfigured, reportPlacesNotConfigured, searchPlaces } from './googlePlaces';
export { forgetPeopleToken, hasPeopleAccess, isPeopleApiSupported, requestPeopleAccess, resetPeopleAccess, searchPeople } from './googlePeople';
export { fetchEventsInRange } from './eventRangeFetch';
export { searchEventItems, searchEventOccurrenceItems } from './eventSearch';
export { normalizeGoogleEvent, fetchGoogleEventItems } from './googleEventFetch';
export { dedupeSearchResults, GOOGLE_SEARCH_EVENT_TYPES, searchGoogleEvents, SEARCH_OCCURRENCE_WINDOW_MONTHS } from './googleEventSearch';
export { isRateLimitError, isUnauthorizedError, sleep, withRateLimitRetry } from './serviceHelpers';
export { fetchHolidays } from './userProfileAndHolidays';
export { fetchAccountProfile } from './accountProfiles';
export { connectAccount, disconnectAccount, ensureAccountToken, loadAccountData, reconnectAccount, restoreProviderAccounts } from './accountConnect';
