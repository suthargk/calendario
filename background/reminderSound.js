/* exported playReminderSound */

// Plays the reminder chime. A service worker can't make sound itself, so this
// asks an offscreen document (public/offscreen.html + offscreen.js) to — one
// that exists only for as long as audio is playing and is recreated on demand.
// Played from here, once, rather than from each page's reminder card, so the
// chime doesn't sound once per open tab and works with no page open at all.

const OFFSCREEN_DOCUMENT_URL = "offscreen.html";
let creatingOffscreenDocument = null;

const ensureOffscreenDocument = async () => {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
  });
  if (existing.length) return;

  // createDocument throws if one already exists, so concurrent callers share
  // one creation.
  if (!creatingOffscreenDocument) {
    creatingOffscreenDocument = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_DOCUMENT_URL,
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play a chime when an event reminder comes due.",
      })
      .finally(() => {
        creatingOffscreenDocument = null;
      });
  }
  await creatingOffscreenDocument;
};

const playReminderSound = async () => {
  if (!chrome.offscreen) return null; // Chrome older than 109
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage({ type: "CALENDARIO_PLAY_REMINDER_SOUND" });
};
