import { useState } from "react";

import useAccentClasses from "../../common/useAccentClasses";

// Soft avatar backgrounds, picked from the address so a guest keeps their
// color; the first is the user's accent color.
const TONES = [
  null,
  "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300",
];

const hashEmail = (email) =>
  [...email].reduce((sum, char) => sum + char.charCodeAt(0), 0);

// "Gaurav Suthar" -> "GS"; an address alone gives its first letter.
const initialsOf = (name, email) => {
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[words.length - 1][0]}`;
  return (name || email)[0];
};

// A guest's profile photo, or — with none, or one that fails to load — a
// colored circle with their initials. `small` is the suggestion list's size.
const GuestAvatar = ({ email, name, photoUrl, small = false }) => {
  const accent = useAccentClasses();
  const [failedUrl, setFailedUrl] = useState(null);
  const tone = TONES[hashEmail(email) % TONES.length] || `${accent.soft} ${accent.text}`;

  if (photoUrl && failedUrl !== photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        // Profile photos come from Google's CDN, which rejects a Referer it
        // doesn't recognise.
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(photoUrl)}
        className={`${small ? "h-5 w-5" : "h-7 w-7"} shrink-0 rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold uppercase ${
        small ? "h-5 w-5 text-[8.5px]" : "h-7 w-7 text-[12px]"
      } ${tone}`}
    >
      {small ? initialsOf(name, email) : (name || email)[0]}
    </span>
  );
};

export default GuestAvatar;
