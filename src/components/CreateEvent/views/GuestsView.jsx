import { useState } from "react";

import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { useCreateEvent } from "../CreateEventContext";
import SubHeader from "../parts/SubHeader";
import {
  FooterNote,
  Group,
  PrimaryButton,
  Row,
  SectionLabel,
  SheetBody,
  SheetFooter,
} from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";

const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const MAX_SUGGESTIONS = 4;

const Avatar = ({ email }) => {
  const accent = useAccentClasses();
  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold uppercase ${accent.soft} ${accent.text}`}
    >
      {email[0]}
    </span>
  );
};

const GuestsView = () => {
  const accent = useAccentClasses();
  const { form, setField, back, contacts, t } = useCreateEvent();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);

  const known = new Set(form.guests.map((email) => email.toLowerCase()));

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

    if (valid.length) setField({ guests: [...form.guests, ...valid] });
    setError(rejected.length ? "guestInvalid" : null);
    setDraft(rejected.join(" "));
  };

  const query = draft.trim().toLowerCase();
  const suggestions = contacts
    .filter((email) => !known.has(email) && (!query || email.includes(query)))
    .slice(0, MAX_SUGGESTIONS);

  return (
    <>
      <SubHeader title={t("addGuests")} />
      <SheetBody>
        <div>
          <Group>
            <div className="flex min-h-[40px] items-center px-3 py-1.5">
              <input
                autoFocus
                type="email"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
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
                onBlur={() => draft.trim() && commit(draft)}
                placeholder={t("guestPlaceholder")}
                aria-label={t("guestPlaceholder")}
                aria-invalid={Boolean(error)}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
              />
            </div>
          </Group>
          {error && (
            <p role="alert" className="pt-1.5 text-[11px] text-red-600 dark:text-red-400">
              {t(error)}
            </p>
          )}
        </div>

        {suggestions.length > 0 && (
          <div>
            <SectionLabel>{t("suggested")}</SectionLabel>
            <Group>
              {suggestions.map((email) => (
                <Row
                  key={email}
                  leading={<Avatar email={email} />}
                  label={email}
                  chevron={false}
                  onClick={() => commit(email)}
                />
              ))}
            </Group>
          </div>
        )}

        {form.guests.length > 0 && (
          <div>
            <SectionLabel>{t("guests")}</SectionLabel>
            <Group>
              {form.guests.map((email) => (
                <div key={email} className="flex min-h-[40px] items-center gap-2.5 px-3 py-1.5">
                  <Avatar email={email} />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-gray-900 dark:text-slate-50">
                    {email}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setField({ guests: form.guests.filter((guest) => guest !== email) })
                    }
                    aria-label={`${t("remove")} ${email}`}
                    className={`text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 rounded-full ${accent.focus}`}
                  >
                    <CloseSolidIcon width={16} height={16} />
                  </button>
                </div>
              ))}
            </Group>
            <FooterNote>{t("guestInviteNote")}</FooterNote>
          </div>
        )}
      </SheetBody>
      <SheetFooter>
        <PrimaryButton onClick={back}>{t("done")}</PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default GuestsView;
