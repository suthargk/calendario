# Google OAuth verification (removing "Google hasn't verified this app")

The **Add guests** search asks for two extra Google permissions on first use (see
`PEOPLE_SCOPES` in `src/store/services/googlePeople.js`). Google treats them as
sensitive scopes, so until the app is verified every user sees the
"Google hasn't verified this app" screen, and unverified apps are capped at 100
users. Verification is done by Google's review team in the Cloud console — this
file is the checklist and the paste-ready text for it.

## 1. Fix these first (a submission is rejected without them)

- [ ] **Privacy policy must cover contacts.** The live policy at
      https://www.gauravsuthar.com/calendario/privacy lists only calendar data and
      account identity. It says nothing about contacts, and nothing about Google's
      Limited Use rules. Add the section in [§4](#4-text-to-add-to-the-privacy-policy).
      The policy lives on your site, not in this repo.
- [ ] **A public homepage** for the app (the Chrome Web Store page alone is usually
      not accepted) that links to the privacy policy, on a domain you can verify.
- [ ] **Verify the domain** (`gauravsuthar.com`) in Google Search Console, with the
      same Google account that owns the Cloud project, and add it under
      *Authorized domains* on the consent screen.
- [ ] **Consent screen basics** filled in: app name, logo, support email, homepage
      URL, privacy policy URL, developer contact email. Names and logo must match
      what users see in the extension.
- [ ] **Add the two scopes to the consent screen** (Data access / Scopes), or
      they can't be reviewed.
- [ ] If the consent screen is still in **Testing**, publish it ("In production");
      verification is requested from there.

## 2. Scope justifications (paste into the "Scopes" form)

Common context for both: *Calendario is a Chrome extension for Google
Calendar. When a user creates an event, the "Add guests" field suggests people to
invite as they type. The permission is optional and asked for only when the user
opens that field and clicks "Allow"; without it the field still works using
addresses from the user's existing events. Requests go from the extension straight
to the Google People API; there is no Calendario server.*

| Scope | Justification |
|---|---|
| `contacts.readonly` | Used to search the user's saved contacts (`people:searchContacts`, fields `names,emailAddresses,photos`) so a contact can be picked as an event guest by name instead of typing an address. Read-only; nothing is written back. |
| `contacts.other.readonly` | Used to search "Other contacts" (`otherContacts:search`, same fields) — people the user has emailed but not saved — which is who they most often invite. The narrower `contacts.readonly` does not return these. |

`directory.readonly` (the company-directory search, Workspace-only) has been
dropped from `PEOPLE_SCOPES` and the People API code to keep the review to the
two scopes above.

## 3. How the data is handled (matches the code today)

- Fields read: name, email address, profile photo URL — nothing else (`READ_MASK`).
- Held **in memory only**, for the open popup/panel, as a search-result cache. It is
  not written to `chrome.storage`, `localStorage`, or any server, and disappears
  when the extension page closes.
- The only place it goes: when the user picks a person, their email and name are
  sent to the Google Calendar API as an attendee of the event being created.
- The photo URL is displayed in the guest list and not stored.
- No analytics, advertising, or sale/transfer of this data to anyone.

## 4. Text to add to the privacy policy

> **Google contacts (optional).** If you choose to allow it when adding guests to an
> event, Calendario reads names, email addresses and profile photos from your Google
> contacts and your "other contacts" (people you have emailed). This is used only to
> suggest people to invite as you type. These results are requested directly from Google by
> the extension on your device, are kept in memory only while the extension is open,
> and are never stored, sent to any server of ours, or shared with anyone. The only
> contact information that leaves your device is the email address and name of a
> person you select, which is sent to Google Calendar as a guest on the event you are
> creating. You can revoke access at any time at
> https://myaccount.google.com/permissions.
>
> **Event reminders.** To show reminder notifications, Calendario keeps a
> short-lived list of your upcoming reminders on your own device: the event title,
> start time, reminder time and a link to the event. It is used only to show the
> reminder (a notification, a small card on the page you are viewing, and a short
> sound) and is removed within about an hour after the event starts, when you sign
> out, or when you turn reminder notifications off in Settings. It is stored
> locally in your browser, is never sent to us or to anyone else, and is not used
> for any other purpose. You can turn reminder notifications off, or have them
> close automatically after a time you choose, at any point in Settings.
>
> **Google API Services User Data Policy.** Calendario's use and transfer of
> information received from Google APIs to any other app will adhere to the
> [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy),
> including the Limited Use requirements.

Also worth adding while editing the policy: the location field sends what you type
to Google Places for suggestions (only when a Places key is configured).

The event-reminders paragraph above matches the code in `background/notifications.js`:
the pending list and the "already shown" list live in `chrome.storage.local`, are
pruned about an hour after each event starts, and the pending list is emptied when a
provider is signed out or reminder notifications are switched off. If that retention
changes, change the paragraph with it.

### Data protection mechanisms (for the "sensitive data" flag)

Chrome Web Store's Data access review wants the policy to say *how* sensitive data
(OAuth tokens, contacts, calendar data) is protected, not just what's collected.
Add this section — text matches what the code actually does:

> **How your data is protected.** All requests to Google, Microsoft and Google
> Places APIs are made over HTTPS/TLS directly from your browser; Calendario has no
> backend server that data passes through or is stored on. Your Google and
> Microsoft access tokens are kept in `chrome.storage.local`, which is sandboxed to
> this extension and is not readable by websites or other extensions. Contact
> search results (name, email, photo) are held in memory only for the lifetime of
> the open popup and are never written to disk. Each token is scoped to the
> minimum permissions you granted and can be revoked at any time from
> https://myaccount.google.com/permissions (Google) or your Microsoft account's
> app permissions page. Uninstalling the extension removes all locally stored
> tokens and cached data.

## 5. Demo video (YouTube, "unlisted" is fine)

Google's requirements are on the *Verification Center* page of the console — check
them there, since they change. A video that has passed review generally shows, in
English and in one continuous take:

1. The extension installed, the user signing in.
2. Create Event → **Add guests** → the **Allow** prompt → Google's consent screen
   showing the requested permissions → granting it.
3. Typing a name and each source returning suggestions (a saved contact and an
   "other contact").
4. Picking one and creating the event, then opening it in Google Calendar to show the
   guest was added.
5. Where access is revoked (myaccount.google.com/permissions).

Say out loud, or caption, *why* each scope is needed.

## 6. Submit

Google Cloud console → **Google Auth platform → Verification Center** → *Prepare for
verification* → fill in the justifications from §2, add the video link and homepage,
and submit. Reviewers reply by email to the developer contact address; expect
follow-up questions, and reply from the same thread. Review can take days to weeks.

Adding scopes later, or changing the app name/logo/privacy policy, sends the app
back through review — so finish §1 before submitting.

## Note on the base sign-in scope

Sign-in already requests `https://www.googleapis.com/auth/calendar`, which is also
a sensitive scope. If that consent screen ever shows the same warning, it's the same
process and the same submission — it covers every scope on the screen, not just these.

## 7. After a rejection: fix the pages, then appeal

Google's first review flagged three things (home page purpose, app name mismatch,
insufficient privacy policy). An appeal that only says "our pages are fine" tends to
fail — publish the fixes below first, then appeal describing them. Every sentence in
the appeal answers must be true of the live pages when you send them.

### Check first
- **Consent screen → Application home page** must be `https://www.gauravsuthar.com/calendario`,
  not the portfolio root. The root page names neither the app nor its purpose, which
  would explain the first two flags at once.
- The **app name** field must read exactly `Calendario` (no extra words, no trailing space).

### Home page (gauravsuthar.com/calendario)
It already explains what the app does. Add what Google looks for — why each Google
permission is used — as a visible section (not just the footer), and put the app name
at the very top of the hero:

> **How Calendario uses your Google data**
> Calendario asks you to sign in with Google so it can show your Google Calendar in the
> toolbar popup. It requests: **Google Calendar** access, to display your events and to
> create, edit, RSVP to and delete events when you ask; your **email address and profile**
> (name, photo), to show which account is signed in; and, only if you choose to allow it
> when adding guests, **read-only access to your contacts and other contacts**, used
> only to suggest people to invite as you type.
> Calendario has no server: your data goes directly between your browser and Google, is
> never sold or used for advertising, and is not stored anywhere else. Calendario's use
> of information received from Google APIs adheres to the Google API Services User Data
> Policy, including the Limited Use requirements. [Privacy Policy]

### Privacy policy
- Add the §4 text (contacts, event reminders + Limited Use).
- **"What We Access"**: add contacts and other contacts (names, emails, photo URLs), each with what it's used for.
- **Analytics**: the policy says the extension uses Google Analytics. The extension
  contains no analytics code. If that section describes your *website*, say so; if it
  describes nothing, delete it. A policy that contradicts the product is a rejection
  reason of its own.
- Add short **security** ("requests use HTTPS; tokens are kept in the browser's extension
  storage") and **deletion** ("disconnect an account in Settings, uninstall, or revoke at
  myaccount.google.com/permissions") statements, and bump the "Last updated" date.

### Appeal answers (each ≤ 1000 characters)

**Your home page does not explain the purpose of your app**
```
Calendario is a Chrome extension that shows a user's Google Calendar and Outlook events in one toolbar popup. Its home page, https://www.gauravsuthar.com/calendario, states this purpose in the opening section. We have now also added a section titled "How Calendario uses your Google data" that explains what each requested Google permission is for: Calendar access, to display and to create, edit, RSVP to and delete the user's own events; email and profile, to show which account is signed in; and optional read-only contacts access, used only to suggest guests while the user creates an event. The section links to the privacy policy and states our compliance with the Google API Services User Data Policy, including Limited Use. Please review the updated page at the URL above.
```

**The app name does not match your home page**
```
The app name on our OAuth consent screen is "Calendario". The home page https://www.gauravsuthar.com/calendario uses the identical name, spelled the same way, in the page title, the header brand, the opening section and the footer, and it is also the name of the extension in the Chrome Web Store and its manifest. The consent screen's application home page URL points to this page rather than to our personal portfolio site. We have also made the name more prominent at the top of the page, so that a reviewer landing on it sees "Calendario" first.
```

**Your privacy policy page does not have sufficient content**
```
We have expanded the privacy policy at https://www.gauravsuthar.com/calendario/privacy. It now lists every Google user data type the app accesses (calendar events; account name, email and photo; and, optionally, contacts and other contacts names, emails and photos) and what each is used for, plus how that data is protected (HTTPS in transit, extension-sandboxed storage, no backend server). It states that data moves directly between the user's browser and Google, is kept only in the browser or in memory, and is never sent to our servers, sold, or used for advertising. It explains security, retention and deletion (disconnect, uninstall, revoke at myaccount.google.com/permissions) and includes the Google API Services User Data Policy / Limited Use statement. We also corrected the analytics section so it matches what the extension actually does.
```

**Additional info** (replace the two bracketed links)
```
Calendario is a free Manifest V3 Chrome extension with no backend: all API calls go from the user's browser straight to Google (and Microsoft). Google scopes: calendar, userinfo.email, userinfo.profile; and, requested only when the user clicks "Allow" under Create Event > Add guests, contacts.readonly and contacts.other.readonly. Cloud project number: 221343553901. Chrome Web Store: [PASTE LINK]. Demo video: [PASTE YOUTUBE LINK]. Any Google account can sign in, so no test credentials are needed. Support: gaurav.suthar161@gmail.com.
```
