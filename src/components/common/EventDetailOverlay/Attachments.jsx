import React, { useState } from 'react';
import { useTranslation } from '../../../i18n';
import FileIcon from '../../../assets/icons/FileIcon';

// Outlook file attachments have no browsable URL (Graph only returns them as
// inline base64), so downloading means building a Blob and clicking a
// throwaway link — unlike Google's, which just hyperlinks straight to
// `fileUrl`.
const downloadFromContentBytes = (attachment) => {
  const byteCharacters = atob(attachment.contentBytes);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i += 1) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], {
    type: attachment.contentType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.title;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const Attachments = ({ attachments }) => {
  const { t } = useTranslation();
  const [fileAttachment, setFileAttachments] = useState(() => {
    return attachments.length > 5
      ? { listAttachments: attachments.slice(0, 5), showMoreButton: true }
      : { listAttachments: attachments, showMoreButton: false };
  });

  const handleSeeMore = () => {
    setFileAttachments((prev) => {
      return { ...prev, listAttachments: attachments, showMoreButton: false };
    });
  };

  return (
    <div>
      <h2 className="font-medium text-xs">
        <span>{t("attachments")} </span>
        <span className="font-semibold text-gray-500 dark:text-slate-400">
          ({attachments.length})
        </span>
      </h2>

      <ul className="flex flex-wrap gap-1 mt-2">
        {fileAttachment.listAttachments.map((attachment) => {
          const className =
            'flex items-center gap-1 dark:hover:bg-slate-700 rounded-full text-xs border border-gray-200 dark:border-slate-700 px-[3.5px] py-0.5 text-gray-700 dark:text-slate-300 duration-300 hover:bg-gray-50';
          const icon = attachment.iconLink ? (
            <img
              src={attachment.iconLink}
              className="rounded-full w-[13px] h-[13px]"
            />
          ) : (
            <FileIcon className="w-[13px] h-[13px] shrink-0" />
          );

          // Truncated with CSS (not sliced as a string) — attachment.title
          // also doubles as the actual download filename for Outlook blob
          // downloads below, so the underlying string has to stay intact.
          const titleEl = (
            <span
              title={attachment.title}
              className="truncate max-w-[140px]"
            >
              {attachment.title}
            </span>
          );

          if (attachment.fileUrl) {
            return (
              <li key={attachment.fileId}>
                <a
                  target="__blank"
                  href={attachment.fileUrl}
                  className={className}
                >
                  {icon}
                  {titleEl}
                </a>
              </li>
            );
          }

          if (attachment.contentBytes) {
            return (
              <li key={attachment.fileId}>
                <button
                  type="button"
                  onClick={() => downloadFromContentBytes(attachment)}
                  className={className}
                >
                  {icon}
                  {titleEl}
                </button>
              </li>
            );
          }

          // Neither a browsable URL nor inline content (e.g. an embedded
          // email/event attachment) — show it, but it's not actionable.
          return (
            <li key={attachment.fileId} className="min-w-0">
              <span className={className}>
                {icon}
                {titleEl}
              </span>
            </li>
          );
        })}
      </ul>
      {fileAttachment.showMoreButton ? (
        <button
          onClick={handleSeeMore}
          className="text-blue-500 text-xs mt-2 underline dark:text-slate-100"
        >
          {t("seeMore")}
        </button>
      ) : null}
    </div>
  );
};

export default Attachments;
