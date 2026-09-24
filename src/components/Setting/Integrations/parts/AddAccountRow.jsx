import React, { useState } from "react";

import NextChevron from "../../../../assets/icons/NextChevron";
import PlusIcon from "../../../../assets/icons/PlusIcon";
import { useTranslation } from "../../../../i18n";
import useAccentClasses from "../../../common/useAccentClasses";

// `providers` are the calendar accounts that aren't connected yet, each
// `{ id, label, Icon, busy, onConnect }`. With one left the row connects it
// straight away; with several it first asks which. Hidden once none are left,
// since only one account per provider is supported.
const AddAccountRow = ({ providers }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  if (!providers.length) return null;

  const handleClick = () => {
    if (providers.length === 1) {
      providers[0].onConnect();
    } else {
      setIsPickerOpen((open) => !open);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={providers.length === 1 && providers[0].busy}
        aria-expanded={providers.length > 1 ? isPickerOpen : undefined}
        className={`flex w-full items-center gap-3 rounded-xl border border-dashed border-gray-300 py-2 px-3 text-left duration-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800/60 ${accent.focus}`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-200">
          <PlusIcon width={18} height={18} />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-gray-900 dark:text-slate-50">
            {t("addAnotherAccount")}
          </span>
          <span className="block text-xs text-gray-500 dark:text-slate-400">
            {t("addAnotherAccountDescription")}
          </span>
        </div>
        <NextChevron
          className={`mr-1 h-2.5 w-2.5 shrink-0 text-gray-300 duration-200 dark:text-slate-600 ${
            isPickerOpen ? "rotate-90" : ""
          }`}
        />
      </button>

      {isPickerOpen && providers.length > 1 && (
        <div className="flex gap-2">
          {providers.map(({ id, label, Icon, busy, onConnect }) => (
            <button
              key={id}
              type="button"
              disabled={busy}
              onClick={() => {
                setIsPickerOpen(false);
                onConnect();
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-800 duration-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800 ${accent.focus}`}
            >
              <Icon width={16} height={16} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default AddAccountRow;
