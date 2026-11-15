import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import AttendeeOutlineIcon from "../../../assets/icons/AttendeeOutlineIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import SearchIcon from "../../../assets/icons/SearchIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import GuestAvatar from "../parts/GuestAvatar";
import { LinkButton } from "../parts/ui";
import useAccentClasses from "../../common/useAccentClasses";
import { GUEST_FILE_ACCEPT, importGuestEmails } from "../../../utils/guestFileImport";
import { fill } from "../repeatLabels";
import useGuestSuggestions from "../useGuestSuggestions";

const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
// Google Calendar refuses events with more guests than this.
const MAX_GUESTS = 200;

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

const getGuestsValue = (guests, t) => {
  if (!guests.length) return null;
  return guests.length === 1
    ? guests[0].name || guests[0].email
    : fill(t("guestsCount"), { n: guests.length });
};

// Pressing a button would blur the search field, whose suggestion list then
// closes and shifts everything below it — so the click lands on whatever slid
// into place. Holding focus in the field for the press avoids that.
const keepFocus = (e) => e.preventDefault();

const UploadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" />
  </svg>
);

// What an import did, in a line or two: how many were added and from which
// columns, or why nothing was.
const ImportNote = ({ note, t }) => {
  if (note.status === "loading") {
    return <p className="text-[11px] text-gray-500 dark:text-slate-400">{t("guestImportReading")}</p>;
  }
  if (note.status === "error") {
    return (
      <p role="alert" className="text-[11px] text-red-600 dark:text-red-400">
        {t(note.key)}
      </p>
    );
  }

  const lines = [
    fill(t(note.added === 1 ? "guestImportAddedOne" : "guestImportAdded"), {
      n: note.added,
      file: note.file,
    }),
    fill(t(note.columns.length === 1 ? "guestImportColumn" : "guestImportColumns"), {
      columns: note.columns.join(", "),
    }),
    note.duplicates > 0 && fill(t("guestImportDuplicates"), { n: note.duplicates }),
    note.overLimit > 0 && fill(t("guestImportOverLimit"), { n: note.overLimit, max: MAX_GUESTS }),
  ].filter(Boolean);

  return (
    <div role="status" className="space-y-0.5 text-[11px] text-gray-500 dark:text-slate-400">
      {lines.map((line, index) => (
        <p key={line} className={index === 0 ? "font-medium text-gray-700 dark:text-slate-300" : ""}>
          {line}
        </p>
      ))}
    </div>
  );
};

const GuestsSection = ({ spacerRef }) => {
  const accent = useAccentClasses();
  const { form, setField, contacts, t } = useCreateEvent();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isOptionalMode, setIsOptionalMode] = useState(false);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const [importNote, setImportNote] = useState(null);
  // The guests a "Clear all" just removed, kept so it can be undone.
  const [clearedGuests, setClearedGuests] = useState(null);

  const known = new Set(form.guests.map(({ email }) => email));

  // Pasting "a@x.com, b@y.com" or a whole column of addresses adds them all;
  // anything that isn't an address is left in the field to be fixed.
  const commit = (raw, profile = null) => {
    const tokens = raw.split(/[\s,;]+/).filter(Boolean);
    const valid = [];
    const rejected = [];

    tokens.forEach((token) => {
      const email = token.toLowerCase();
      if (!EMAIL_PATTERN.test(token)) rejected.push(token);
      else if (!known.has(email) && !valid.includes(email)) valid.push(email);
    });

    if (valid.length) {
      setClearedGuests(null);
      setField({
        guests: [
          ...form.guests,
          ...valid.map((email) => ({
            email,
            optional: isOptionalMode,
            // A pick from the suggestions carries its name and photo along.
            ...(profile && { name: profile.name, photoUrl: profile.photoUrl }),
          })),
        ],
      });
    }
    setError(rejected.length ? "guestInvalid" : null);
    setDraft(rejected.join(" "));
  };

  // Reads the addresses out of a chosen spreadsheet and adds the ones that
  // aren't guests already, up to Google's limit.
  const importFile = async (file) => {
    setImportNote({ status: "loading" });
    try {
      const { emails, columns } = await importGuestEmails(file);
      const fresh = emails.filter((email) => !known.has(email));
      const room = Math.max(0, MAX_GUESTS - form.guests.length);
      const added = fresh.slice(0, room);

      if (added.length) {
        setClearedGuests(null);
        setField({
          guests: [
            ...form.guests,
            ...added.map((email) => ({ email, optional: isOptionalMode })),
          ],
        });
      }
      setImportNote({
        status: "done",
        file: file.name,
        added: added.length,
        duplicates: emails.length - fresh.length,
        overLimit: fresh.length - added.length,
        columns: columns.map(({ label }) => label),
      });
    } catch (importError) {
      setImportNote({ status: "error", key: importError.message });
    }
  };

  const clearAll = () => {
    setClearedGuests(form.guests);
    setImportNote(null);
    setField({ guests: [] });
  };

  // Puts the cleared guests back, keeping anyone added since.
  const undoClear = () => {
    const current = new Set(form.guests.map(({ email }) => email));
    setField({
      guests: [...clearedGuests.filter(({ email }) => !current.has(email)), ...form.guests],
    });
    setClearedGuests(null);
  };

  const { suggestions, access, problem, isSearching, requestAccess } = useGuestSuggestions({
    query: draft,
    localContacts: contacts,
    excluded: known,
  });
  const [dismissed, setDismissed] = useState(false);
  const visibleSuggestions = isFocused && !dismissed ? suggestions : [];
  const isOpen = visibleSuggestions.length > 0;

  // Which suggestion Enter picks: the first, unless what's typed is already
  // a whole address (then Enter adds exactly that) — until the arrow keys
  // choose one. Reset whenever the text changes.
  const [nav, setNav] = useState({ draft: "", index: 0 });
  const activeIndex = nav.draft === draft ? nav.index : EMAIL_PATTERN.test(draft.trim()) ? -1 : 0;
  const setActiveIndex = (index) => setNav({ draft, index });

  // Escape closes just the list. The sheet's own Escape handler (window,
  // capture phase) stands down while a data-anchored-popover is shown, which
  // the list is marked as — same as LocationField's.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setDismissed(true);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen]);

  // The list floats over the form (the card clips its overflow), so it's
  // placed against the search field, below it — or above when there's no
  // room — and follows it as the form scrolls.
  const fieldRef = useRef(null);
  const [menuBox, setMenuBox] = useState(null);
  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const place = () => {
      const field = fieldRef.current?.getBoundingClientRect();
      if (!field) return;
      const bounds = document.querySelector(".app")?.getBoundingClientRect() || { top: 0, bottom: window.innerHeight };
      const below = bounds.bottom - field.bottom - 12;
      const above = field.top - bounds.top - 12;
      const up = below < 160 && above > below;
      setMenuBox({
        left: field.left,
        width: field.width,
        ...(up ? { bottom: window.innerHeight - field.top + 6 } : { top: field.bottom + 6 }),
        maxHeight: Math.min(240, Math.max(up ? above : below, 96)),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [isOpen, visibleSuggestions.length]);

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
          ref={fieldRef}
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
              setDismissed(false);
            }}
            onFocus={() => setIsFocused(true)}
            onKeyDown={(e) => {
              if (isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                e.preventDefault();
                const step = e.key === "ArrowDown" ? 1 : -1;
                const count = visibleSuggestions.length;
                setActiveIndex(activeIndex < 0 ? (step > 0 ? 0 : count - 1) : (activeIndex + step + count) % count);
                return;
              }
              if (isOpen && e.key === "Enter" && activeIndex >= 0) {
                e.preventDefault();
                const picked = visibleSuggestions[activeIndex];
                commit(picked.email, picked);
                return;
              }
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
            role="combobox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
          />
          {isSearching && (
            <SpinnerIcon width={13} height={13} className="shrink-0 text-gray-400 dark:text-slate-500" />
          )}
        </label>
        {error && (
          <p role="alert" className="pt-1.5 text-[11px] text-red-600 dark:text-red-400">
            {t(error)}
          </p>
        )}
      </div>

      {access === "needed" && (
        <div className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] text-gray-700 dark:text-slate-300 ${accent.tint}`}>
          <span className="min-w-0 flex-1">{t("guestContactsPrompt")}</span>
          <button
            type="button"
            onClick={requestAccess}
            onMouseDown={keepFocus}
            className={`shrink-0 font-semibold focus-visible:outline focus-visible:outline-2 ${accent.text} ${accent.focus}`}
          >
            {t("guestContactsAllow")}
          </button>
        </div>
      )}

      {problem && (
        <p role="alert" className="text-[11px] text-red-600 dark:text-red-400">
          {t(problem === "disabled" ? "guestContactsDisabled" : "guestContactsError")}
        </p>
      )}

      {isOpen &&
        menuBox &&
        createPortal(
          <ul
            role="listbox"
            data-anchored-popover=""
            aria-label={t("suggested")}
            style={{ position: "fixed", ...menuBox }}
            className="z-[70] overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-xl shadow-black/10 dark:border-slate-600 dark:bg-slate-700 dark:shadow-black/40"
          >
            {visibleSuggestions.map((suggestion, index) => (
              <li key={suggestion.email} role="option" aria-selected={index === activeIndex}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={keepFocus}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => commit(suggestion.email, suggestion)}
                  className={`flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left ${
                    index === activeIndex ? "bg-gray-100 dark:bg-white/[0.06]" : ""
                  }`}
                >
                  <GuestAvatar {...suggestion} small />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-gray-900 dark:text-slate-50">
                      {suggestion.name || suggestion.email}
                    </span>
                    {suggestion.name && (
                      <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                        {suggestion.email}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>,
          document.querySelector(".app") || document.body,
        )}

      {form.guests.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">
            {fill(t(form.guests.length === 1 ? "guestsCountOne" : "guestsCount"), {
              n: form.guests.length,
            })}
          </span>
          <button
            type="button"
            onClick={clearAll}
            onMouseDown={keepFocus}
            className={`rounded text-[11px] font-semibold text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
          >
            {t("guestsClearAll")}
          </button>
        </div>
      )}

      {clearedGuests && form.guests.length === 0 && (
        <div role="status" className="flex items-center justify-between gap-3 text-[11px] text-gray-500 dark:text-slate-400">
          <span>
            {fill(t(clearedGuests.length === 1 ? "guestsClearedOne" : "guestsCleared"), {
              n: clearedGuests.length,
            })}
          </span>
          <button
            type="button"
            onClick={undoClear}
            onMouseDown={keepFocus}
            className={`rounded font-semibold focus-visible:outline focus-visible:outline-2 ${accent.text} ${accent.focus}`}
          >
            {t("undoLabel")}
          </button>
        </div>
      )}

      {form.guests.length > 0 && (
        // A long import would otherwise push everything below it off-screen.
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {form.guests.map(({ email, optional, name, photoUrl }) => (
            <li
              key={email}
              className="flex items-center gap-2.5 rounded-lg bg-gray-50 px-2.5 py-2 dark:bg-slate-700/40"
            >
              <GuestAvatar email={email} name={name} photoUrl={photoUrl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-gray-900 dark:text-slate-50">
                  {name || getDisplayName(email)}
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
                onMouseDown={keepFocus}
                aria-label={`${t("remove")} ${email}`}
                className={`rounded-full text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
              >
                <CloseSolidIcon width={16} height={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={fileRef}
        type="file"
        accept={GUEST_FILE_ACCEPT}
        hidden
        aria-label={t("guestImportFile")}
        onChange={(e) => {
          const [file] = e.target.files;
          // Cleared so choosing the same file again still fires.
          e.target.value = "";
          if (file) importFile(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <LinkButton
          icon={<UploadIcon />}
          disabled={importNote?.status === "loading"}
          onMouseDown={keepFocus}
          onClick={() => fileRef.current?.click()}
        >
          {t("guestImportFile")}
        </LinkButton>
        <LinkButton
          icon={<PlusIcon width={14} height={14} />}
          onMouseDown={keepFocus}
          onClick={() => {
              setIsOptionalMode((optional) => !optional);
            inputRef.current?.focus();
          }}
        >
          {t(isOptionalMode ? "addRequiredGuests" : "addOptionalGuests")}
        </LinkButton>
      </div>

      {importNote && <ImportNote note={importNote} t={t} />}

      {form.guests.length > 0 && (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">{t("guestInviteNote")}</p>
      )}
    </CollapsibleCard>
  );
};

export default GuestsSection;
