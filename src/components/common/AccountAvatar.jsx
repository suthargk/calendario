import { useState } from "react";

import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import GoogleIcon from "../../assets/logo/GoogleIcon";

export const PROVIDER_ICONS = {
  google: GoogleIcon,
  outlook: OutlookIcon,
  zoom: ZoomIcon,
};

// Accounts without a photo get their initials on one of these, picked by
// hashing the email so an account keeps the same color everywhere.
const INITIALS_BACKGROUNDS = [
  "bg-rose-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-fuchsia-500",
  "bg-teal-500",
  "bg-indigo-500",
];

// FNV-1a plus a final bit mix: emails sharing a long suffix ("…@gmail.com")
// otherwise land on the same few low bits, i.e. the same color.
const hashString = (value) => {
  let hash = [...(value || "")].reduce(
    (acc, char) => Math.imul(acc ^ char.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x45d9f3b) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
};

export const getInitials = (name) => {
  if (!name) return "";
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
};

const SIZES = {
  xs: { box: "h-6 w-6 text-[10px]", badge: 0 },
  stack: { box: "h-7 w-7 text-[11px]", badge: 0 },
  sm: { box: "h-9 w-9 text-xs", badge: 12 },
  md: { box: "h-11 w-11 text-sm", badge: 14 },
  lg: { box: "h-12 w-12 text-base", badge: 16 },
  xl: { box: "h-14 w-14 text-lg", badge: 0 },
};

// A connected account's photo — or colored initials when it has none (or
// the photo fails to load) — with the provider's logo badged on the corner.
const AccountAvatar = ({ profile, provider, size = "md", showBadge = true, className = "" }) => {
  const [hasImageError, setHasImageError] = useState(false);
  const { box, badge } = SIZES[size];
  const name = profile?.name || profile?.email || "";
  const Icon = PROVIDER_ICONS[provider];
  // The cached copy of the photo when there is one (see accountProfiles.js).
  const picture = profile?.pictureDataUrl || profile?.picture;
  const background =
    INITIALS_BACKGROUNDS[hashString(profile?.email || name) % INITIALS_BACKGROUNDS.length];

  return (
    <div className={`relative shrink-0 ${className}`}>
      {picture && !hasImageError ? (
        <img
          src={picture}
          alt=""
          className={`${box} rounded-full object-cover`}
          referrerPolicy="no-referrer"
          onError={() => setHasImageError(true)}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`${box} ${background} flex items-center justify-center rounded-full font-semibold text-white`}
        >
          {getInitials(name) || "?"}
        </div>
      )}
      {showBadge && badge > 0 && Icon && (
        <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-[2px] shadow ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10">
          <Icon width={badge} height={badge} />
        </div>
      )}
    </div>
  );
};

export default AccountAvatar;
