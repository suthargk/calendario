import { useRef, useState } from "react";

import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import FileIcon from "../../../assets/icons/FileIcon";
import PaperclipIcon from "../../../assets/icons/PaperclipIcon";
import {
  formatFileSize,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from "../../../utils/eventAttachments";
import { supportsAttachments } from "../calendarAccounts";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import { LinkButton } from "../parts/ui";
import { fill } from "../repeatLabels";
import useAccentClasses from "../../common/useAccentClasses";

const UploadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" />
  </svg>
);

const getHint = (t) =>
  fill(t("attachmentsHint"), {
    n: MAX_ATTACHMENTS,
    size: formatFileSize(MAX_ATTACHMENT_BYTES),
  });

// Every file the event will have: the ones already on it (when editing),
// then the new ones.
const getFolded = (names, t) => {
  if (!names.length) return getHint(t);
  return names.length === 1 ? names[0] : fill(t("attachmentsCount"), { n: names.length });
};

const FileRow = ({ name, size, url, onRemove, removeLabel, accent }) => (
  <li className="flex items-center gap-2.5 rounded-lg bg-gray-50 px-2.5 py-2 dark:bg-slate-700/40">
    <span className={`shrink-0 ${accent.text}`}>
      <FileIcon width={16} height={16} />
    </span>
    <span className="min-w-0 flex-1">
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={`block truncate text-[12px] font-medium text-gray-900 hover:underline dark:text-slate-50 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
        >
          {name}
        </a>
      ) : (
        <span className="block truncate text-[12px] font-medium text-gray-900 dark:text-slate-50">
          {name}
        </span>
      )}
      {size != null && (
        <span className="block text-[11px] text-gray-500 dark:text-slate-400">
          {formatFileSize(size)}
        </span>
      )}
    </span>
    <button
      type="button"
      onClick={onRemove}
      aria-label={removeLabel}
      className={`rounded-full text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
    >
      <CloseSolidIcon width={16} height={16} />
    </button>
  </li>
);

// Files picked from disk. They're only held here; they're uploaded (to Drive
// for Google, straight onto the event for Outlook) when the event is saved.
// An event being edited lists its own files above them; those can only be
// removed, which takes effect on save too.
const AttachmentsSection = ({ spacerRef }) => {
  const accent = useAccentClasses();
  const { form, setField, t } = useCreateEvent();
  const [errors, setErrors] = useState([]);
  const fileRef = useRef(null);
  const nextId = useRef(0);

  const addFiles = (picked) => {
    const problems = [];
    const accepted = [];
    const limitMessage = fill(t("attachmentsLimit"), { n: MAX_ATTACHMENTS });

    picked.forEach((file) => {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        problems.push(fill(t("attachmentTooLarge"), { name: file.name, size: formatFileSize(MAX_ATTACHMENT_BYTES) }));
      } else if (form.attachments.length + accepted.length >= MAX_ATTACHMENTS) {
        if (!problems.includes(limitMessage)) problems.push(limitMessage);
      } else {
        accepted.push({ id: (nextId.current += 1), file });
      }
    });

    setErrors(problems);
    if (accepted.length) setField({ attachments: [...form.attachments, ...accepted] });
  };

  const remove = (id) => {
    setErrors([]);
    setField({ attachments: form.attachments.filter((item) => item.id !== id) });
  };

  const removeExisting = (id) => {
    setErrors([]);
    setField({ existingAttachments: form.existingAttachments.filter((item) => item.id !== id) });
  };

  // An added Google account can't upload to Drive (see supportsAttachments),
  // though it can still take files off an event it's editing.
  const canUpload = supportsAttachments(form);
  if (!canUpload && !form.existingAttachments.length) return null;

  const fileNames = [
    ...form.existingAttachments.map(({ name }) => name),
    ...form.attachments.map(({ file }) => file.name),
  ];

  return (
    <CollapsibleCard
      icon={<PaperclipIcon width={20} height={20} />}
      title={t("addAttachments")}
      subtitle={getHint(t)}
      foldedSubtitle={getFolded(fileNames, t)}
      spacerRef={spacerRef}
    >
      {fileNames.length > 0 && (
        <ul className="space-y-1.5">
          {form.existingAttachments.map(({ id, name, size, url }) => (
            <FileRow
              key={`existing-${id}`}
              name={name}
              size={size}
              url={url}
              onRemove={() => removeExisting(id)}
              removeLabel={`${t("remove")} ${name}`}
              accent={accent}
            />
          ))}
          {form.attachments.map(({ id, file }) => (
            <FileRow
              key={id}
              name={file.name}
              size={file.size}
              onRemove={() => remove(id)}
              removeLabel={`${t("remove")} ${file.name}`}
              accent={accent}
            />
          ))}
        </ul>
      )}

      {canUpload && (
        <>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            aria-label={t("uploadFiles")}
            onChange={(e) => {
              const picked = [...e.target.files];
              // Cleared so choosing the same file again still fires.
              e.target.value = "";
              if (picked.length) addFiles(picked);
            }}
          />
          <div>
            <LinkButton
              icon={<UploadIcon />}
              disabled={form.attachments.length >= MAX_ATTACHMENTS}
              onClick={() => fileRef.current?.click()}
            >
              {t("uploadFiles")}
            </LinkButton>
          </div>
        </>
      )}

      {errors.map((error) => (
        <p key={error} role="alert" className="text-[11px] text-red-600 dark:text-red-400">
          {error}
        </p>
      ))}

      {canUpload && (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">
          {t(form.provider === "outlook" ? "attachmentsOutlookNote" : "attachmentsDriveNote")}
        </p>
      )}
    </CollapsibleCard>
  );
};

export default AttachmentsSection;
