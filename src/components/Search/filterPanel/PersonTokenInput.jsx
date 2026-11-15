import { useMemo, useState } from "react";

import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import useGuestSuggestions from "../../CreateEvent/useGuestSuggestions";
import { avatarColor, initials, shortName } from "./people";

const MAX_SUGGESTIONS = 5;

const Avatar = ({ value, className = "" }) => (
  <span
    className={`shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-semibold ${avatarColor(value)} ${className}`}
  >
    {initials(value)}
  </span>
);

// The People tab's "With" field: each picked person is a token (avatar,
// short name, ×), followed by an "Add person" box. Typing suggests people
// from your events, then your Google contacts when you've already allowed
// that (the create-event guest search — this field never asks for it);
// Enter adds the highlighted suggestion (or the typed text as-is), Backspace
// on an empty box removes the last person.
const PersonTokenInput = ({ values, onChange, people, placeholder, focusRingClass, t }) => {
  const [draft, setDraft] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);

  const { suggestions: contacts } = useGuestSuggestions({
    query: draft,
    localContacts: [],
    excluded: [],
  });

  const suggestions = useMemo(() => {
    const needle = draft.trim().toLowerCase();
    if (!needle) return [];
    const picked = new Set(values.map((value) => value.toLowerCase()));
    const fromEvents = people.filter(
      (person) =>
        person.name.toLowerCase().includes(needle) ||
        person.email.toLowerCase().includes(needle),
    );
    const fromContacts = contacts.map(({ email, name }) => ({ email, name: name || "" }));
    const seenEmails = new Set();
    return [...fromEvents, ...fromContacts]
      .filter((person) => {
        const email = person.email.toLowerCase();
        if (seenEmails.has(email) || picked.has((person.name || person.email).toLowerCase())) {
          return false;
        }
        seenEmails.add(email);
        return true;
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [draft, people, contacts, values]);

  const add = (value) => {
    const trimmed = value.trim();
    setDraft("");
    setActiveIndex(0);
    if (!trimmed || values.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      return;
    }
    onChange([...values, trimmed]);
  };
  const remove = (value) => onChange(values.filter((existing) => existing !== value));
  // A suggestion is stored by name when it has one (that's what the chip
  // matches on and what reads back nicely), else by email.
  const addPerson = (person) => add(person.name || person.email);

  const isOpen = isFocused && suggestions.length > 0;

  return (
    <div className="relative">
      <div
        onClick={(e) => e.currentTarget.querySelector("input")?.focus()}
        className="flex flex-wrap items-center gap-1 min-h-[32px] px-1 py-[3px] rounded-lg border cursor-text border-gray-200 bg-white focus-within:border-gray-300 dark:border-slate-700 dark:bg-slate-800 dark:focus-within:border-slate-600"
      >
        {values.map((value) => (
          <span
            key={value}
            className="flex items-center gap-1 max-w-full h-6 pl-1 pr-1 rounded-md border text-[11px] font-medium border-gray-200 bg-gray-50 text-gray-800 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50"
          >
            <Avatar value={value} />
            <span className="truncate">{shortName(value)}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                remove(value);
              }}
              aria-label={`${t("remove")} ${value}`}
              className={`shrink-0 p-0.5 rounded text-gray-400 hover:text-gray-700 dark:text-slate-400 dark:hover:text-white ${focusRingClass}`}
            >
              <CloseSolidIcon className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setActiveIndex(0);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            // Whatever's half-typed when leaving the field still counts.
            if (draft.trim()) add(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              if (!isOpen) return;
              e.preventDefault();
              e.stopPropagation();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActiveIndex((index) => (index + step + suggestions.length) % suggestions.length);
            } else if (e.key === "Enter" || e.key === ",") {
              if (!draft.trim()) return;
              e.preventDefault();
              if (isOpen) addPerson(suggestions[activeIndex]);
              else add(draft);
            } else if (e.key === "Backspace" && !draft && values.length) {
              remove(values[values.length - 1]);
            } else if (e.key === "Escape" && draft) {
              // Clears the box first; a second Escape closes the sheet.
              e.preventDefault();
              e.stopPropagation();
              setDraft("");
            }
          }}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-label={placeholder}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          className="flex-1 min-w-[90px] h-6 px-1.5 border-0 bg-transparent text-[11px] text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-0 dark:text-slate-50 dark:placeholder:text-slate-400"
        />
      </div>

      {isOpen && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-10 py-1 rounded-xl border shadow-lg border-gray-200 bg-white dark:border-slate-600 dark:bg-slate-700"
        >
          {suggestions.map((person, index) => (
            <li key={person.email} role="option" aria-selected={index === activeIndex}>
              <button
                type="button"
                // mousedown, not click: picking must happen before the input's
                // blur, which would otherwise add the half-typed text first.
                onMouseDown={(e) => {
                  e.preventDefault();
                  addPerson(person);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left ${index === activeIndex ? "bg-gray-100 dark:bg-white/5" : ""}`}
              >
                <Avatar value={person.name || person.email} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-medium text-gray-800 dark:text-slate-50">
                    {person.name || person.email}
                  </span>
                  {person.name && (
                    <span className="block truncate text-[10px] text-gray-400 dark:text-slate-400">
                      {person.email}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PersonTokenInput;
