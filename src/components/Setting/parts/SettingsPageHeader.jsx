import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { outlineColor } from "../../../color";
import BackButton from "../../common/BackButton";

// Back · title · close row shared by the Settings sub-pages (a provider's
// accounts, one account's details).
const SettingsPageHeader = ({ title, onBack, onClose }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="mb-3 grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <BackButton onClick={onBack} />
      <h2 className="truncate text-center text-base font-semibold tracking-wide text-gray-800 dark:text-slate-50">
        {title}
      </h2>
      <button
        type="button"
        onClick={onClose}
        className={`p-[3px] cursor-pointer text-gray-400 dark:text-slate-400 border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        <CloseSolidIcon className="w-5 h-5" />
      </button>
    </div>
  );
};

export default SettingsPageHeader;
