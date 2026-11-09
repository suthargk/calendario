import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { outlineColor } from "../../../color";
import BackButton from "../../common/BackButton";

// Back · title · close row shared by the Settings sub-pages (a provider's
// accounts, one account's details). The two side columns share the leftover
// width equally, so the title sits in the middle of the page rather than
// between a wide Back and a narrow close button.
const SettingsPageHeader = ({ title, onBack, onClose }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="mb-3 grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2">
      <BackButton onClick={onBack} className="justify-self-start" />
      <h2 className="truncate text-center text-base font-semibold tracking-wide text-gray-800 dark:text-slate-50">
        {title}
      </h2>
      <button
        type="button"
        onClick={onClose}
        className={`justify-self-end flex h-7 w-7 items-center justify-center rounded-full cursor-pointer transition-colors bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:bg-[#1c2230] dark:text-[#a3abbd] dark:hover:bg-[#262d3b] dark:hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        <CloseSolidIcon className="w-4 h-4" />
      </button>
    </div>
  );
};

export default SettingsPageHeader;
