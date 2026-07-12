import React, { useContext } from "react";
import { AccentColorContext } from "../../../App";
import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import { bgColor, textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const Location = ({ location }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

  return (
    <div className="flex items-start gap-2.5">
      <div
        className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-white ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`}
      >
        <MapPinIcon width={9} height={9} fill="currentColor" stroke="none" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-slate-400">
          {t("location")}
        </p>
        <p className="text-xs text-gray-700 dark:text-slate-300 truncate mt-0.5">
          {location}
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`inline-flex items-center gap-1 text-xs hover:underline mt-1 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.dark}`}
        >
          {t("openInMaps")}
          <ExternalLinkIcon width={10} height={10} />
        </a>
      </div>
    </div>
  );
};

export default Location;
