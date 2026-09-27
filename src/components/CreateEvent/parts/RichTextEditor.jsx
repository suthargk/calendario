import { useCallback, useEffect, useRef, useState } from "react";

import { isEditorEmpty } from "../../../utils/sanitizeEventDescription";
import { useCreateEvent } from "../CreateEventContext";
import useAccentClasses from "../../common/useAccentClasses";

// A small rich-text editor over a contentEditable, limited to what Google
// Calendar's description supports: bold, italic, underline, bulleted and
// numbered lists, and links. Formatting goes through document.execCommand —
// deprecated on paper but the one API every Chromium build (the only engine
// an extension runs in) still implements for this, and it avoids shipping an
// editor framework for six buttons. The editor is uncontrolled: it owns its
// DOM and reports HTML upward, since re-rendering it from state would reset
// the caret on every keystroke.

const COMMANDS = [
  { id: "bold", command: "bold", labelKey: "editorBold", glyph: <b>B</b> },
  { id: "italic", command: "italic", labelKey: "editorItalic", glyph: <i>I</i> },
  { id: "underline", command: "underline", labelKey: "editorUnderline", glyph: <u>U</u> },
  {
    id: "ul",
    command: "insertUnorderedList",
    labelKey: "editorBulletList",
    glyph: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <circle cx="2.5" cy="4" r="1.3" /><circle cx="2.5" cy="8" r="1.3" /><circle cx="2.5" cy="12" r="1.3" />
        <rect x="6" y="3.2" width="8" height="1.6" rx=".8" /><rect x="6" y="7.2" width="8" height="1.6" rx=".8" /><rect x="6" y="11.2" width="8" height="1.6" rx=".8" />
      </svg>
    ),
  },
  {
    id: "ol",
    command: "insertOrderedList",
    labelKey: "editorNumberedList",
    glyph: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <text x="0.5" y="5.5" fontSize="5" fontWeight="700">1</text><text x="0.5" y="9.5" fontSize="5" fontWeight="700">2</text><text x="0.5" y="13.5" fontSize="5" fontWeight="700">3</text>
        <rect x="6" y="3.2" width="8" height="1.6" rx=".8" /><rect x="6" y="7.2" width="8" height="1.6" rx=".8" /><rect x="6" y="11.2" width="8" height="1.6" rx=".8" />
      </svg>
    ),
  },
];

const toolButton =
  "flex h-7 w-7 items-center justify-center rounded-lg text-[13px] transition-colors focus-visible:outline focus-visible:outline-2";

const normalizeUrl = (url) => {
  const trimmed = url.trim();
  if (!trimmed) return "";
  return /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

// `inline` sets it inside a card rather than a page of its own: the toolbar
// drops below the text and the box sizes to its content instead of filling
// the screen. `onExpand` adds a button at the toolbar's end to carry on in a
// full-screen editor (see DescriptionView).
const RichTextEditor = ({ initialHtml, onChange, inline = false, onExpand }) => {
  const accent = useAccentClasses();
  const { t } = useCreateEvent();
  const editorRef = useRef(null);
  const savedRange = useRef(null);
  const [active, setActive] = useState({});
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  // The HTML the DOM was last set to or reported, to tell this editor's own
  // edits coming back as `initialHtml` from changes made elsewhere.
  const lastHtml = useRef(initialHtml);

  useEffect(() => {
    const editor = editorRef.current;
    editor.innerHTML = initialHtml;
    // Without scrolling: it can mount while its sheet is still sliding up
    // from below the screen, and focusing it there scrolls every ancestor
    // (even the app's own overflow-hidden frame) to show it — the form
    // behind would jump.
    editor.focus({ preventScroll: true });
    // A page of its own opens with the caret after the text, ready to go on.
    if (!inline) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
    }
    // Only the mount-time value seeds the DOM; see the note above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Edited somewhere else meanwhile (the full-screen editor, over this one):
  // take the new text. Never on this editor's own changes, which would reset
  // the caret.
  useEffect(() => {
    if (initialHtml === lastHtml.current) return;
    lastHtml.current = initialHtml;
    editorRef.current.innerHTML = initialHtml;
  }, [initialHtml]);

  const refreshActive = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection.rangeCount || !editor.contains(selection.anchorNode)) return;

    setActive(
      Object.fromEntries(
        COMMANDS.map(({ id, command }) => [id, document.queryCommandState(command)]),
      ),
    );
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshActive);
    return () => document.removeEventListener("selectionchange", refreshActive);
  }, [refreshActive]);

  const emitChange = () => {
    const editor = editorRef.current;
    // Browsers leave a lone <br> behind once everything is deleted, which
    // would defeat the :empty placeholder.
    if (isEditorEmpty(editor.innerHTML)) editor.innerHTML = "";
    lastHtml.current = editor.innerHTML;
    onChange(editor.innerHTML);
  };

  const run = (command, value) => {
    editorRef.current.focus();
    document.execCommand(command, false, value);
    emitChange();
    refreshActive();
  };

  const openLink = () => {
    const selection = window.getSelection();
    savedRange.current = selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    setIsLinkOpen(true);
  };

  const applyLink = () => {
    const url = normalizeUrl(linkUrl);
    setIsLinkOpen(false);
    setLinkUrl("");
    if (!url) return;

    editorRef.current.focus();
    const selection = window.getSelection();
    selection.removeAllRanges();
    if (savedRange.current) selection.addRange(savedRange.current);

    if (selection.isCollapsed) {
      document.execCommand("insertHTML", false, `<a href="${url.replaceAll('"', "%22")}">${url.replaceAll("<", "")}</a>`);
    } else {
      document.execCommand("createLink", false, url);
    }
    emitChange();
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800 ${
        inline ? "" : "min-h-0 flex-1"
      }`}
    >
      <div
        role="toolbar"
        aria-label={t("editorToolbar")}
        className={`flex items-center gap-1 border-gray-200 px-2 py-1.5 dark:border-slate-700 ${
          inline ? "order-3 border-t bg-gray-50 dark:bg-slate-800/60" : "border-b"
        }`}
      >
        {COMMANDS.map(({ id, command, labelKey, glyph }) => (
          <button
            key={id}
            type="button"
            title={t(labelKey)}
            aria-label={t(labelKey)}
            aria-pressed={Boolean(active[id])}
            // Keep the selection in the editor while the button is pressed.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(command)}
            className={`${toolButton} ${accent.focus} ${
              active[id]
                ? `${accent.soft} ${accent.text}`
                : "text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            {glyph}
          </button>
        ))}
        <button
          type="button"
          title={t("editorLink")}
          aria-label={t("editorLink")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLink}
          className={`${toolButton} ${accent.focus} text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
            <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
          </svg>
        </button>
        {onExpand && (
          <button
            type="button"
            title={t("editorFullScreen")}
            aria-label={t("editorFullScreen")}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onExpand}
            className={`${toolButton} ${accent.focus} ml-auto text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700`}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
          </button>
        )}
      </div>

      {isLinkOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
          className={`flex items-center gap-2 border-gray-200 px-3 py-2 dark:border-slate-700 ${
            inline ? "order-2 border-t" : "border-b"
          }`}
        >
          <input
            autoFocus
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://"
            aria-label={t("editorLinkUrl")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50"
          />
          <button type="submit" className={`text-[14px] font-semibold ${accent.text}`}>
            {t("editorLinkApply")}
          </button>
        </form>
      )}

      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label={t("addDescription")}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={t("descriptionPlaceholder")}
        onInput={emitChange}
        onPaste={(e) => {
          // Pasted HTML drags in foreign fonts/colors; keep just the text.
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className={`order-1 overflow-y-auto break-words px-3 py-2.5 text-[13px] leading-relaxed text-gray-900 outline-none empty:before:pointer-events-none empty:before:text-gray-400 empty:before:content-[attr(data-placeholder)] dark:text-slate-50 dark:empty:before:text-slate-500 [&_a]:text-blue-600 [&_a]:underline dark:[&_a]:text-blue-400 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 ${inline ? "max-h-56 min-h-[72px]" : "min-h-[160px] flex-1"}`}
      />
    </div>
  );
};

export default RichTextEditor;
