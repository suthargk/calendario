import { useRef, useState } from "react";

import CloseIcon from "../../../assets/icons/CloseIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { formatDurationShort } from "../../../utils/timeFormat";
import useAccentClasses from "../../common/useAccentClasses";
import { applyPrefill } from "../createEventForm";
import { useCreateEvent } from "../CreateEventContext";
import { getTemplates, removeTemplate, saveTemplate } from "../eventTemplates";
import { fill } from "../repeatLabels";

const chip =
  "inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[12px] font-medium transition-colors";

// A new event's templates: one tap fills the form from a saved one, and the
// form so far can be saved as one once it has a title.
const TemplatesBar = () => {
  const { form, setField, t, currentAccount } = useCreateEvent();
  const accent = useAccentClasses();
  const [templates, setTemplates] = useState(getTemplates);
  const [isEditing, setIsEditing] = useState(false);
  const [savedName, setSavedName] = useState(null);
  const rowRef = useRef(null);

  const canSave = form.title.trim().length > 0;
  if (!templates.length && !canSave) return null;

  // Reminders get fresh ids, as the list keys on them.
  // A Focus time / Out of office template needs the account's primary
  // calendar, and is a plain event on Outlook.
  const apply = (template) => {
    const { reminders, eventType = "default" } = template.fields;
    const special = eventType !== "default" && form.provider === "google";
    const primary = special && (currentAccount?.allCalendars || []).find((calendar) => calendar.primary);
    setField(
      applyPrefill(form, {
        ...template.fields,
        eventType: special ? eventType : "default",
        ...(primary && { calendarId: primary.id }),
        reminders: Array.isArray(reminders) ? reminders.map((reminder) => ({ ...reminder, id: crypto.randomUUID() })) : null,
      }),
    );
  };
  const save = () => {
    setTemplates(saveTemplate(form));
    setSavedName(form.title.trim());
    // The new one goes first; bring it into view.
    rowRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    setTimeout(() => setSavedName(null), 2000);
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-slate-500">
          {t("templatesLabel")}
        </span>
        {templates.length > 0 && (
          <button
            type="button"
            onClick={() => setIsEditing((value) => !value)}
            className={`text-[12px] font-medium ${accent.text} ${accent.focus}`}
          >
            {isEditing ? t("templatesDone") : t("templatesEdit")}
          </button>
        )}
      </div>
      <div ref={rowRef} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {templates.map((template) =>
          isEditing ? (
            <button
              key={template.id}
              type="button"
              onClick={() => setTemplates(removeTemplate(template.id))}
              aria-label={fill(t("templateRemove"), { name: template.name })}
              className={`${chip} border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 ${accent.focus}`}
            >
              {template.name}
              <CloseIcon width={9} height={9} aria-hidden="true" />
            </button>
          ) : (
            <button
              key={template.id}
              type="button"
              onClick={() => apply(template)}
              className={`${chip} border-gray-200 bg-white text-gray-800 hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/60 ${accent.focus}`}
            >
              {template.name}
              {template.fields.durationMinutes && (
                <span className="text-gray-400 dark:text-slate-500">· {formatDurationShort(template.fields.durationMinutes)}</span>
              )}
            </button>
          ),
        )}
        {canSave && !isEditing && (
          <button
            type="button"
            onClick={save}
            className={`${chip} border-dashed border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/60 ${accent.focus}`}
          >
            <PlusIcon width={11} height={11} aria-hidden="true" />
            {t("templateSave")}
          </button>
        )}
      </div>
      <span role="status" className={savedName ? "block text-[11.5px] text-emerald-600 dark:text-emerald-400" : "sr-only"}>
        {savedName ? fill(t("templateSaved"), { name: savedName }) : ""}
      </span>
    </div>
  );
};

export default TemplatesBar;
