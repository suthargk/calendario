// Plays the reminder chime. Runs in the offscreen document created by
// background/reminderSound.js — a service worker has no audio output, and an
// offscreen document with the AUDIO_PLAYBACK reason is the one place Chrome
// lets an extension play sound without a page or a user gesture. Synthesized
// with Web Audio (a soft two-note bell) rather than shipped as an audio file.

const NOTES = [
  { frequency: 880, at: 0 }, // A5
  { frequency: 1318.51, at: 0.17 }, // E6
];
const RING_SECONDS = 1.1;

const playChime = async () => {
  const context = new AudioContext();
  await context.resume();

  const master = context.createGain();
  master.gain.value = 0.3;
  master.connect(context.destination);

  NOTES.forEach(({ frequency, at }) => {
    const start = context.currentTime + at;
    // A quiet octave-and-a-bit partial on top of the fundamental gives it a
    // bell-like ring instead of a bare sine beep.
    [
      { ratio: 1, level: 1 },
      { ratio: 2.76, level: 0.18 },
    ].forEach(({ ratio, level }) => {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * ratio;
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(level, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + RING_SECONDS);
      oscillator.connect(envelope).connect(master);
      oscillator.start(start);
      oscillator.stop(start + RING_SECONDS + 0.05);
    });
  });

  const totalMs = (NOTES[NOTES.length - 1].at + RING_SECONDS + 0.2) * 1000;
  setTimeout(() => context.close(), totalMs);
  return context.state;
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CALENDARIO_PLAY_REMINDER_SOUND") return;
  playChime()
    .then((state) => sendResponse({ ok: true, state }))
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  return true; // async response
});
