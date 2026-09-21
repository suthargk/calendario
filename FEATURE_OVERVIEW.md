# Calendario — Feature Overview

Calendario is a browser extension that brings your Google Calendar and Outlook Calendar into one lightweight popup, so you can see and act on your day without opening either calendar app.

## Multi-provider calendar sync
- Connect **Google Calendar** and **Microsoft Outlook/Graph** side by side — events from both show up in a single merged view.
- Toggle individual calendars on or off per account (e.g. a shared "Family" or "Work" calendar), not just the primary one.
- Manual "Sync Now" per account, plus automatic background refresh.

## Home view
- Day-by-day agenda list with event cards showing time, title, and attendees at a glance.
- Compact month calendar for quickly jumping to any date, plus an expandable full-month popover.
- Search across events.
- Live "upcoming in Xm" and "in progress" indicators, with a progress bar for ongoing events.

## Event details
- Full event detail overlay: title, description, date/time & duration, location, video-call join link (Google Meet / Teams), attendees with response status, and attachments (with download).
- One-tap **RSVP** — accept, decline, or mark tentative — directly from the event card or detail view, synced back to the provider.
- Quick actions: open the event in the provider's own web calendar, copy the shareable event link, view reminder settings.
- Delete an event (single occurrence or the whole recurring series).

## Creating events
- The location field suggests places from Google Places as you type (when a Places API key is configured — see GOOGLE_AUTH_SETUP.md); without a key it is a plain text field. Picking a suggestion fills in the full address.

## Toolbar presence
- The extension icon shows the start time of your next event today, or "NOW" while a meeting is in progress — no need to open the popup to check what's next.
- Badge updates automatically as meetings start/end and respects your chosen 12-hour/24-hour time format.

## Personalization
- Light/dark mode with several accent color themes.
- 12-hour or 24-hour time display, with an optional live current-time clock in the header.
- **15 languages** supported, including English, Hindi, Spanish, French, German, Portuguese, Italian, Turkish, Tamil, Telugu, Bengali, Japanese, Korean, Chinese (Simplified), and Arabic.
- Holiday calendar overlay.

## Privacy-minded by design
- Runs entirely client-side against Google/Microsoft's own APIs — no third-party server in between.
- Sign in/out per provider independently at any time from Settings.
