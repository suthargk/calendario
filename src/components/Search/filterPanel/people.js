// The "With" field's people: who can be suggested, how a picked person is
// stored in the attendee: chip, and how one is drawn.

// Everyone who appears as a guest in the given events (not you, not a room),
// one entry per email, most frequent first — the people you meet most are
// the likeliest to be searched for.
export const collectPeople = (events) => {
  const byEmail = new Map();
  events.forEach((event) => {
    (event.attendees || []).forEach((attendee) => {
      if (attendee.self || attendee.resource || !attendee.email) return;
      const key = attendee.email.toLowerCase();
      const entry = byEmail.get(key) || {
        email: attendee.email,
        name: attendee.displayName || "",
        count: 0,
      };
      entry.count += 1;
      if (!entry.name && attendee.displayName) entry.name = attendee.displayName;
      byEmail.set(key, entry);
    });
  });
  return [...byEmail.values()].sort((a, b) => b.count - a.count);
};

// The people in an attendee: chip. They're joined with "&" (all of them must
// be on the event — see buildChipPredicate's AND terms); a hand-typed comma
// list splits the same way here.
const PERSON_SEPARATOR_RE = /\s*(?:&&|&|\band\b|,)\s*/i;
export const chipPeople = (chip) =>
  chip ? chip.value.split(PERSON_SEPARATOR_RE).map((name) => name.trim()).filter(Boolean) : [];
export const joinPeople = (names) => names.join(" & ");

// "Khushi Nair" -> "Khushi N."; an email shows its local part.
export const shortName = (value) => {
  const base = value.includes("@") ? value.split("@")[0] : value;
  return base.replace(/^(\S+)\s+(\S).*$/, "$1 $2.");
};

export const initials = (value) => {
  const base = value.includes("@") ? value.split("@")[0] : value;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
};

// A stable color per person, so the same name always gets the same avatar.
// Spelled out in full so Tailwind's scanner emits every class.
const AVATAR_COLORS = [
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
];
export const avatarColor = (value) => {
  let hash = 0;
  for (const char of value.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};
