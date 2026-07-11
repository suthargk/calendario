import React, { useContext } from "react";
import { AccentColorContext } from "../../../App";
import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import { bgColor, borderColor, subtleBgColor, textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

// A generic decorative map graphic, not tied to the real address — Google's
// key-free embed (tried first) didn't reliably render actual map tiles in
// practice, and the static-maps API needs a billing-enabled key this
// project doesn't have. This is intentionally generic/schematic rather than
// pretending to be a real geocoded map of the location.
const FakeMapThumbnail = ({ className }) => (
  <div
    className={`relative overflow-hidden -mr-2 bg-gray-100 dark:bg-slate-700 ${className}`}
  >
    <svg
      viewBox="0 0 120 80"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full text-gray-300 dark:text-slate-500"
    >
      <path
        d="M0 18h120M0 44h120M0 64h120"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M22 0v80M58 0v80M94 0v80"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M0 30l120 10"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.6"
      />
    </svg>
    <div className="absolute inset-0 flex items-center justify-center">
      <MapPinIcon
        width={20}
        height={20}
        fill="currentColor"
        stroke="white"
        strokeWidth="1.5"
        className="text-red-500 drop-shadow"
      />
    </div>
  </div>
);

const Location = ({ location }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

  return (
    <div className="overflow-hidden">
      <h2 className="font-medium text-xs flex items-center gap-1.5">
        <MapPinIcon
          width={13}
          height={13}
          className="text-gray-500 dark:text-slate-400"
        />
        {t("location")}
      </h2>
      <div
        className={`mt-2 flex items-center gap-2.5 rounded-lg px-2 border border-opacity-25 dark:border-opacity-25 ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark}`}
      >
        <div
          className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-white ${bgColor[accentColor].dark} ${bgColor[accentColor].darkMode}`}
        >
          <MapPinIcon width={9} height={9} fill="currentColor" stroke="none" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-gray-700 dark:text-slate-300 truncate">
            {location}
          </p>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1 text-xs hover:underline mt-0.5 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.dark}`}
          >
            {t("openInMaps")}
            <ExternalLinkIcon width={10} height={10} />
          </a>
        </div>
        <FakeMapThumbnail className="shrink-0 w-24 h-14 rounded-md" />
      </div>
    </div>
  );
};

export default Location;
