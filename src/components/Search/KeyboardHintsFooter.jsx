const KeyboardHintsFooter = ({ visible, t }) => {
  if (!visible) return null;

  return (
    <div className="flex items-center justify-end gap-3 pt-2 mt-1 border-t border-gray-100 dark:border-slate-700 text-[11px] text-gray-400 dark:text-slate-500">
      <span className="flex items-center gap-1">
        <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
          ↑↓
        </kbd>
        {t("kbdNavigate")}
      </span>
      <span className="flex items-center gap-1">
        <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
          ↵
        </kbd>
        {t("kbdSelect")}
      </span>
      <span className="flex items-center gap-1">
        <kbd className="px-1 py-0.5 rounded border border-gray-200 dark:border-slate-700 leading-none">
          esc
        </kbd>
        {t("kbdClose")}
      </span>
    </div>
  );
};

export default KeyboardHintsFooter;
