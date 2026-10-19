import React, { useState } from 'react';
import { useTranslation } from '../../../i18n';
import DownloadIcon from '../../../assets/icons/DownloadIcon';
import useAccentClasses from '../useAccentClasses';
import { DetailGroup, DetailSection } from './detailUi';

// Google's Calendar API attachment resource has no size field at all, and
// neither provider labels the file type in plain language — both are
// inferred here from the MIME type (Google: `mimeType`, Outlook: normalized
// to `contentType`).
const FILE_TYPE_RULES = [
  { test: /spreadsheet|ms-excel/i, badge: 'XLS', label: 'Excel Spreadsheet', className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' },
  { test: /wordprocessing|msword/i, badge: 'DOC', label: 'Word Document', className: 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300' },
  { test: /presentation|powerpoint/i, badge: 'PPT', label: 'PowerPoint Presentation', className: 'bg-orange-50 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300' },
  { test: /pdf/i, badge: 'PDF', label: 'PDF Document', className: 'bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300' },
  { test: /^image\//i, badge: 'IMG', label: 'Image', className: 'bg-purple-50 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300' },
  { test: /zip|compressed|archive/i, badge: 'ZIP', label: 'Archive', className: 'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
  { test: /^text\/plain/i, badge: 'TXT', label: 'Text File', className: 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300' },
];

const getFileTypeInfo = (mimeType) => {
  const match = FILE_TYPE_RULES.find((rule) => rule.test.test(mimeType || ''));
  return match || { badge: 'FILE', label: 'File', className: 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300' };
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
      className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-[9px] font-bold tracking-wide ${fileType.className}`}
    >
      {fileType.badge}
    </div>
  );

  const body = (
    <div className="min-w-0 flex-1">
      <p
        title={attachment.title}
        className="text-[13px] text-gray-900 dark:text-slate-50 truncate"
      >
        {attachment.title}
      </p>
      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400 truncate">
        {fileType.label}
        {sizeLabel ? ` • ${sizeLabel}` : ''}
      </p>
    </div>
  );

  const rowClassName = 'flex items-center gap-3 px-3 py-2 transition-colors';
  const hoverClassName = 'hover:bg-gray-50 dark:hover:bg-slate-700/50';

  if (attachment.fileUrl) {
    return (
      <a
        target="_blank"
        rel="noreferrer"
        href={attachment.fileUrl}
        className={`${rowClassName} ${hoverClassName}`}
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
        className={`${rowClassName} ${hoverClassName} w-full text-left`}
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

// Beyond this many, attachments collapse behind a "See all" row rather than
// pushing the rest of the page down an unbounded amount.
const VISIBLE_LIMIT = 4;

const Attachments = ({ attachments }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [showAll, setShowAll] = useState(false);

  const visibleAttachments = showAll ? attachments : attachments.slice(0, VISIBLE_LIMIT);
  const remainingCount = attachments.length - VISIBLE_LIMIT;

  return (
    <DetailSection title={t('attachments')} count={attachments.length}>
      <DetailGroup>
        {visibleAttachments.map((attachment) => (
          <AttachmentCard key={attachment.fileId || attachment.id || attachment.title} attachment={attachment} />
        ))}
        {!showAll && remainingCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowAll(true);
            }}
            className={`flex w-full items-center justify-center px-3 py-2 text-[12px] font-semibold transition-colors hover:bg-gray-50 dark:hover:bg-slate-700/50 ${accent.text}`}
          >
            {t('seeAll')} (+{remainingCount})
          </button>
        )}
      </DetailGroup>
    </DetailSection>
  );
};

export default Attachments;
