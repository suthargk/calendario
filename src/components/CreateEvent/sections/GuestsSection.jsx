import { useRef, useState } from "react";

import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import SearchIcon from "../../../assets/icons/SearchIcon";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import { LinkButton } from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";
import { fill } from "../repeatLabels";

const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const MAX_SUGGESTIONS = 4;

// Soft avatar backgrounds, picked from the address so a guest keeps their
// color; the first is the user's accent color.
const AVATAR_TONES = [
  null,
  "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300",
];

const hashEmail = (email) =>
  [...email].reduce((sum, char) => sum + char.charCodeAt(0), 0);

// "amit.sharma@connectwise.com" -> "Amit Sharma": the address is all there is
// to go on, so the local part stands in for a name.
const getDisplayName = (email) => {
  const name = email
    .split("@")[0]
    .replace(/\d+/g, "")
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
  return name || email;
};

const Avatar = ({ email }) => {
  const accent = useAccentClasses();
  const tone = AVATAR_TONES[hashEmail(email) % AVATAR_TONES.length] || `${accent.soft} ${accent.text}`;

  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold uppercase ${tone}`}
    >
      {email[0]}
    </span>
  );
};

const getGuestsValue = (guests, t) => {
  if (!guests.length) return null;
  return guests.length === 1
    ? guests[0].email
    : fill(t("guestsCount"), { n: guests.length });
};

const GuestsSection = ({ spacerRef }) => {
  const accent = useAccentClasses();
  const { form, setField, contacts, t } = useCreateEvent();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isOptionalMode, setIsOptionalMode] = useState(false);
  const inputRef = useRef(null);

  const known = new Set(form.guests.map(({ email }) => email));

  // Pasting "a@x.com, b@y.com" or a whole column of addresses adds them all;
  // anything that isn't an address is left in the field to be fixed.
  const commit = (raw) => {
    const tokens = raw.split(/[\s,;]+/).filter(Boolean);
    const valid = [];
    const rejected = [];

    tokens.forEach((token) => {
      const email = token.toLowerCase();
      if (!EMAIL_PATTERN.test(token)) rejected.push(token);
      else if (!known.has(email) && !valid.includes(email)) valid.push(email);
    });

    if (valid.length) {
      setField({
        guests: [
          ...form.guests,
          ...valid.map((email) => ({ email, optional: isOptionalMode })),
        ],
      });
    }
    setError(rejected.length ? "guestInvalid" : null);
    setDraft(rejected.join(" "));
  };

  const query = draft.trim().toLowerCase();
  const suggestions = isFocused
    ? contacts
        .filter((email) => !known.has(email) && (!query || email.includes(query)))
        .slice(0, MAX_SUGGESTIONS)
    : [];

  return (
    <CollapsibleCard
      icon={<AttendeeOutlineIcon width={20} height={20} />}
      title={t("addGuests")}
      subtitle={t("guestsHint")}
      foldedSubtitle={getGuestsValue(form.guests, t) || t("guestsHint")}
      spacerRef={spacerRef}
    >
      <div>
        <label
          className={`flex h-8 items-center gap-2 rounded-lg border px-2.5 transition-colors ${
            isFocused
              ? `${accent.tint} ${accent.border}`
              : "border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-800"
          }`}
        >
          <SearchIcon width={14} height={14} className="shrink-0 text-gray-400 dark:text-slate-500" />
          <input
            ref={inputRef}
            type="email"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            onFocus={() => setIsFocused(true)}
            onKeyDown={(e) => {
              if (["Enter", ",", ";", " "].includes(e.key) && draft.trim()) {
                e.preventDefault();
                commit(draft);
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (/[\s,;]/.test(text.trim())) {
                e.preventDefault();
                commit(text);
              }
            }}
            onBlur={() => {
              setIsFocused(false);
              if (draft.trim()) commit(draft);
            }}
            placeholder={isOptionalMode ? t("guestPlaceholderOptional") : t("guestPlaceholder")}
            aria-label={isOptionalMode ? t("guestPlaceholderOptional") : t("guestPlaceholder")}
            aria-invalid={Boolean(error)}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
          />
        </label>
        {error && (
          <p role="alert" className="pt-1.5 text-[11px] text-red-600 dark:text-red-400">
            {t(error)}
          </p>
        )}
      </div>

      {suggestions.length > 0 && (
        <ul className="overflow-hidden rounded-lg border border-gray-200 dark:border-slate-700">
          {suggestions.map((email) => (
            <li key={email} className="border-t border-gray-100 first:border-t-0 dark:border-slate-700">
              <button
                type="button"
                // Keep the field focused so its blur doesn't commit a half-typed draft.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(email)}
                className="flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-slate-700/50"
              >
                <Avatar email={email} />
                <span className="min-w-0 flex-1 truncate text-[13px] text-gray-900 dark:text-slate-50">
                  {email}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {form.guests.length > 0 && (
        <ul className="space-y-1.5">
          {form.guests.map(({ email, optional }) => (
            <li
              key={email}
              className="flex items-center gap-2.5 rounded-lg bg-gray-50 px-2.5 py-2 dark:bg-slate-700/40"
            >
              <Avatar email={email} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-gray-900 dark:text-slate-50">
                  {getDisplayName(email)}
                </span>
                <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                  {optional ? `${email} · ${t("guestOptional")}` : email}
                </span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setField({ guests: form.guests.filter((guest) => guest.email !== email) })
                }
                aria-label={`${t("remove")} ${email}`}
                className={`rounded-full text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
              >
                <CloseSolidIcon width={16} height={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <LinkButton
        icon={<PlusIcon width={14} height={14} />}
        onClick={() => {
          setIsOptionalMode((optional) => !optional);
          inputRef.current?.focus();
        }}
      >
        {t(isOptionalMode ? "addRequiredGuests" : "addOptionalGuests")}
      </LinkButton>

      {form.guests.length > 0 && (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">{t("guestInviteNote")}</p>
      )}
    </CollapsibleCard>
  );
};

export default GuestsSection;
