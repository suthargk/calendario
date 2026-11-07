/**
 * Shared storage keys / endpoints / alarm names for the background service
 * worker. Classic (non-module) script — loaded via importScripts from
 * background.js, so these are plain globals, not exports.
 */
/* exported ACCESS_TOKEN_KEY, ENABLED_CALENDAR_IDS_KEY, OUTLOOK_ACCESS_TOKEN_KEY,
   OUTLOOK_REFRESH_TOKEN_KEY, OUTLOOK_TOKEN_EXPIRES_AT_KEY,
   OUTLOOK_ENABLED_CALENDAR_IDS_KEY, OUTLOOK_LOGIN_HINT_KEY, TIME_FORMAT_KEY,
   OPEN_MODE_KEY, DEFAULT_OPEN_MODE, OUTLOOK_AUTHORIZE_ENDPOINT, OUTLOOK_TOKEN_ENDPOINT,
   OUTLOOK_SCOPES, ZOOM_ACCESS_TOKEN_KEY, ZOOM_REFRESH_TOKEN_KEY,
   ZOOM_TOKEN_EXPIRES_AT_KEY, ZOOM_USER_ID_KEY, ZOOM_AUTHORIZE_ENDPOINT,
   ZOOM_TOKEN_ENDPOINT, ZOOM_SCOPES, POLL_TICK_MESSAGE_TYPE, BADGE_ALARM_NAME,
   TRANSITION_ALARM_NAME, OUTLOOK_PROBE_ALARM_2MIN, OUTLOOK_PROBE_ALARM_30MIN,
   BADGE_BG_COLOR, BADGE_TEXT_COLOR, LANGUAGE_KEY, PENDING_REMINDERS_KEY,
   FIRED_REMINDERS_KEY, REMINDER_SYNC_ALARM_NAME, REMINDER_FIRE_ALARM_NAME,
   REMINDER_CARDS_KEY, REMINDER_NOTIFICATIONS_ENABLED_KEY,
   REMINDER_AUTO_CLOSE_KEY, NOTIFICATION_CLOSES_KEY, REMINDER_CLOSE_ALARM_NAME,
   GOOGLE_TOKEN_EXPIRES_AT_KEY, GOOGLE_AUTHORIZE_ENDPOINT, GOOGLE_WEB_SCOPES,
   GOOGLE_TASKS_SCOPE, GOOGLE_TASKS_TOKEN_KEY, GOOGLE_TASKS_EXPIRES_AT_KEY,
   GOOGLE_TASKS_GRANTED_KEY, OUTLOOK_TASKS_SCOPE, OUTLOOK_TASKS_GRANTED_KEY */

const ACCESS_TOKEN_KEY = "google_access_token";
const ENABLED_CALENDAR_IDS_KEY = "enabled_calendar_ids";
// Added Google accounts only (see background/googleAuth.js) — the default
// account's token is renewed by Chrome's identity API, which tracks expiry
// itself.
const GOOGLE_TOKEN_EXPIRES_AT_KEY = "google_token_expires_at";
const GOOGLE_AUTHORIZE_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
// Mirrors manifest.oauth2.scopes, for the web sign-in used by added accounts.
const GOOGLE_WEB_SCOPES =
  "https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile";
const OUTLOOK_ACCESS_TOKEN_KEY = "outlook_access_token";
const OUTLOOK_REFRESH_TOKEN_KEY = "outlook_refresh_token";
const OUTLOOK_TOKEN_EXPIRES_AT_KEY = "outlook_token_expires_at";
const OUTLOOK_ENABLED_CALENDAR_IDS_KEY = "outlook_enabled_calendar_ids";
// Cached from the ID token's `preferred_username` claim after every
// successful sign-in. Passed as `login_hint` on prompt=none requests —
// without it Microsoft can't tell which account's SSO session to check
// silently and just refuses with "interaction_required: Session information
// is not sufficient for single-sign-on", even moments after a fresh
// interactive login. See the comment above runOutlookAuthCodeFlow.
const OUTLOOK_LOGIN_HINT_KEY = "outlook_login_hint";
const TIME_FORMAT_KEY = "time_format"; // "12" | "24" — mirrors src/utils/timeFormat.js
const LANGUAGE_KEY = "language"; // mirrors LANGUAGE_STORAGE_KEY in src/i18n/index.jsx (copied over by useTranslation)
const OPEN_MODE_KEY = "open_mode"; // "popup" | "sidepanel" — mirrors src/components/Setting/Appearance/OpenMode.jsx
const DEFAULT_OPEN_MODE = "sidepanel"; // used until the user picks one in Settings
const OUTLOOK_AUTHORIZE_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const OUTLOOK_TOKEN_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const OUTLOOK_SCOPES =
  "openid profile email offline_access User.Read Calendars.ReadWrite";
// Tasks (Google Tasks / Microsoft To Do) are a separate permission, asked for
// only when the user connects tasks — never part of the calendar sign-in, so
// adding them can't break a working calendar login. See background/tasksAccess.js.
const GOOGLE_TASKS_SCOPE = "https://www.googleapis.com/auth/tasks";
// Added Google accounts only: their tasks token comes from the web sign-in
// and is kept apart from the calendar one (the default account's is cached
// by Chrome's identity API, per scope set).
const GOOGLE_TASKS_TOKEN_KEY = "google_tasks_token";
const GOOGLE_TASKS_EXPIRES_AT_KEY = "google_tasks_token_expires_at";
const GOOGLE_TASKS_GRANTED_KEY = "google_tasks_granted";
const OUTLOOK_TASKS_SCOPE = "Tasks.ReadWrite";
// Set once the user consented to Tasks.ReadWrite for an Outlook account; from
// then on that account's refreshes ask for it too (see getOutlookScopes).
const OUTLOOK_TASKS_GRANTED_KEY = "outlook_tasks_granted";
const ZOOM_ACCESS_TOKEN_KEY = "zoom_access_token";
const ZOOM_REFRESH_TOKEN_KEY = "zoom_refresh_token";
const ZOOM_TOKEN_EXPIRES_AT_KEY = "zoom_token_expires_at";
// Mirrors ZOOM_USER_ID_KEY in src/store/services/zoom.js.
const ZOOM_USER_ID_KEY = "zoom_user_id";
const ZOOM_AUTHORIZE_ENDPOINT = "https://zoom.us/oauth/authorize";
const ZOOM_TOKEN_ENDPOINT = "https://zoom.us/oauth/token";
// Granular scopes (Zoom's current scope system) — read-only: this extension
// only ever displays the signed-in user's own scheduled meetings, never
// creates or edits them.
const ZOOM_SCOPES =
  "user:read:user meeting:read:meeting meeting:read:list_meetings";
const POLL_TICK_MESSAGE_TYPE = "CALENDARIO_POLL_TICK";
const BADGE_ALARM_NAME = "calendario-badge-refresh";
const TRANSITION_ALARM_NAME = "calendario-badge-transition";
const OUTLOOK_PROBE_ALARM_2MIN = "calendario-outlook-probe-2min";
const OUTLOOK_PROBE_ALARM_30MIN = "calendario-outlook-probe-30min";
const BADGE_BG_COLOR = "#524cfc"; // matches the Calendario icon's blue-violet face
const BADGE_TEXT_COLOR = "#ffffff";
// Reminder notifications: the upcoming reminders found by the last scan, and
// the ones already shown (so a re-scan never shows the same one twice).
const PENDING_REMINDERS_KEY = "pending_reminders";
const FIRED_REMINDERS_KEY = "fired_reminders";
const REMINDER_SYNC_ALARM_NAME = "calendario-reminder-sync";
const REMINDER_FIRE_ALARM_NAME = "calendario-reminder-fire";
// Mirrors REMINDER_CARDS_KEY in content-script/constants.js.
const REMINDER_CARDS_KEY = "reminder_cards";
// Settings > Reminder notifications (src/components/Setting/Appearance/
// ReminderNotifications.jsx writes both). Enabled defaults to true;
// auto-close is a number of seconds, 0 meaning "never".
const REMINDER_NOTIFICATIONS_ENABLED_KEY = "reminder_notifications_enabled";
const REMINDER_AUTO_CLOSE_KEY = "reminder_auto_close_seconds";
// {notificationId: closeAtMs} for system notifications waiting to be closed.
const NOTIFICATION_CLOSES_KEY = "reminder_notification_closes";
const REMINDER_CLOSE_ALARM_NAME = "calendario-reminder-close";
