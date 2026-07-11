import React, { useState } from 'react';
import { useTranslation } from '../../../i18n';
import PaperclipIcon from '../../../assets/icons/PaperclipIcon';
import DownloadIcon from '../../../assets/icons/DownloadIcon';

// Google's Calendar API attachment resource has no size field at all, and
// neither provider labels the file type in plain language — both are
// inferred here from the MIME type (Google: `mimeType`, Outlook: normalized
// to `contentType`).
const FILE_TYPE_RULES = [
  { test: /spreadsheet|ms-excel/i, badge: 'XLS', label: 'Excel Spreadsheet', className: 'bg-emerald-600' },
  { test: /wordprocessing|msword/i, badge: 'DOC', label: 'Word Document', className: 'bg-blue-600' },
  { test: /presentation|powerpoint/i, badge: 'PPT', label: 'PowerPoint Presentation', className: 'bg-orange-600' },
  { test: /pdf/i, badge: 'PDF', label: 'PDF Document', className: 'bg-red-600' },
  { test: /^image\//i, badge: 'IMG', label: 'Image', className: 'bg-purple-600' },
  { test: /zip|compressed|archive/i, badge: 'ZIP', label: 'Archive', className: 'bg-amber-600' },
  { test: /^text\/plain/i, badge: 'TXT', label: 'Text File', className: 'bg-gray-500' },
];

const getFileTypeInfo = (mimeType) => {
  const match = FILE_TYPE_RULES.find((rule) => rule.test.test(mimeType || ''));
  return match || { badge: 'FILE', label: 'File', className: 'bg-gray-500' };
};

const formatFileSize = (bytes) => {
  if (typeof bytes !== 'number') return null;
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = bytes / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unitIndex]}`;
};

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
    type: attachment.contentType || attachment.mimeType || 'application/octet-stream',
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

const AttachmentCard = ({ attachment }) => {
  const fileType = getFileTypeInfo(attachment.contentType || attachment.mimeType);
  const sizeLabel = formatFileSize(attachment.size);

  const badge = (
    <div
      className={`shrink-0 w-9 h-9 rounded-md flex items-center justify-center text-[9px] font-bold text-white ${fileType.className}`}
    >
      {fileType.badge}
    </div>
  );

  const body = (
    <div className="min-w-0 flex-1">
      <p
        title={attachment.title}
        className="text-xs font-medium text-gray-800 dark:text-slate-100 truncate"
      >
        {attachment.title}
      </p>
      <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
        {fileType.label}
        {sizeLabel ? ` • ${sizeLabel}` : ''}
      </p>
    </div>
  );

  const rowClassName =
    'flex items-center gap-2.5 border border-gray-200 dark:border-slate-700 rounded-lg p-2 duration-300';

  if (attachment.fileUrl) {
    return (
      <a
        target="_blank"
        rel="noreferrer"
        href={attachment.fileUrl}
        className={`${rowClassName} hover:bg-gray-50 dark:hover:bg-slate-700`}
      >
        {badge}
        {body}
        <DownloadIcon
          width={14}
          height={14}
          className="shrink-0 text-gray-400 dark:text-slate-500"
        />
      </a>
    );
  }

  if (attachment.contentBytes) {
    return (
      <button
        type="button"
        onClick={() => downloadFromContentBytes(attachment)}
        className={`${rowClassName} w-full text-left hover:bg-gray-50 dark:hover:bg-slate-700`}
      >
        {badge}
        {body}
        <DownloadIcon
          width={14}
          height={14}
          className="shrink-0 text-gray-400 dark:text-slate-500"
        />
      </button>
    );
  }

  // Neither a browsable URL nor inline content (e.g. an embedded email/event
  // attachment) — show it, but it's not actionable.
  return (
    <div className={rowClassName}>
      {badge}
      {body}
    </div>
  );
};

// Beyond this many, attachments collapse behind a "+N more attachments"
// link rather than pushing the rest of the overlay down an unbounded amount.
const VISIBLE_LIMIT = 4;

const Attachments = ({ attachments }) => {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);

  const visibleAttachments = showAll ? attachments : attachments.slice(0, VISIBLE_LIMIT);
  const remainingCount = attachments.length - VISIBLE_LIMIT;

  const handleSeeAll = (e) => {
    e.stopPropagation();
    setShowAll(true);
  };

  return (
    <div>
      <h2 className="font-medium text-xs flex items-center gap-1.5">
        <PaperclipIcon width={13} height={13} className="text-gray-500 dark:text-slate-400" />
        <span>{t('attachments')} </span>
        <span className="font-semibold text-gray-500 dark:text-slate-400">
          ({attachments.length})
        </span>
        {!showAll && remainingCount > 0 && (
          <button
            type="button"
            onClick={handleSeeAll}
            className="ml-auto text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            {t('seeAll')}
          </button>
        )}
      </h2>

      <div className="flex flex-col gap-1.5 mt-2">
        {visibleAttachments.map((attachment) => (
          <AttachmentCard key={attachment.fileId} attachment={attachment} />
        ))}
      </div>
      {!showAll && remainingCount > 0 && (
        <button
          type="button"
          onClick={handleSeeAll}
          className="text-xs text-gray-500 dark:text-slate-400 hover:underline mt-2"
        >
          +{remainingCount} {t('moreAttachments')}
        </button>
      )}
    </div>
  );
};

export default Attachments;
