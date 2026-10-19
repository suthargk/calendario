/**
 * Shared constants for the page-launcher content script — see
 * createLauncher.js for the file-level doc comment on what this launcher is.
 * Classic (non-module) scripts, listed together in manifest.json's
 * content_scripts entry so they share one global scope, same reasoning as
 * background.js's importScripts split.
 */
/* exported STORAGE_KEY, OPEN_MODE_KEY, DEFAULT_OPEN_MODE, PAGE_LAUNCHER_ENABLED_KEY,
   EXCLUDED_DOMAINS_KEY, INTRO_SEEN_KEY, DEFAULT_EXCLUDED_DOMAINS, ICON_SIZE,
   GRIP_WIDTH, HIT_WIDTH, EDGE_MARGIN, TILT_SENSITIVITY, TILT_MAX_DEG,
   REMINDER_CARDS_KEY, THEME_PREFERENCE_KEY */

const STORAGE_KEY = "calendario_launcher_top_ratio";
const OPEN_MODE_KEY = "open_mode"; // mirrors background.js / OpenMode.jsx
const DEFAULT_OPEN_MODE = "sidepanel"; // mirrors background/constants.js
const PAGE_LAUNCHER_ENABLED_KEY = "page_launcher_enabled"; // mirrors PageLauncher.jsx
const EXCLUDED_DOMAINS_KEY = "page_launcher_excluded_domains"; // mirrors PageLauncherExcludeSites.jsx
const INTRO_SEEN_KEY = "calendario_launcher_intro_seen";
// Pre-populated so the launcher stays off busy/work-focused sites out of the
// box — sites where a floating "open your calendar" icon is more likely to
// be clutter than useful. Only used until the user actually saves their own
// list (see PageLauncherExcludeSites.jsx, which shares this exact default),
// at which point their save fully replaces it.
const DEFAULT_EXCLUDED_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "live.com",
  "yahoo.com",
  "notion.so",
  "atlassian.net",
  "asana.com",
  "typeform.com",
  "figma.com",
  "bing.com",
];
const ICON_SIZE = 44;
const GRIP_WIDTH = 26;
const HIT_WIDTH = ICON_SIZE + GRIP_WIDTH;
const EDGE_MARGIN = 8;
const TILT_SENSITIVITY = 3; // deg per px of vertical movement in one pointermove tick
const TILT_MAX_DEG = 20;
// Due reminders the background worker wants shown as in-page cards — see
// background/notifications.js (writer) and reminderCards.js (renderer).
const REMINDER_CARDS_KEY = "reminder_cards";
// The popup's Light/Dark/System choice, mirrored from its localStorage — see
// src/utils/themePreference.js.
const THEME_PREFERENCE_KEY = "theme_preference";
