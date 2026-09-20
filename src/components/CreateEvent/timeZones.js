import { getSystemTimeZone } from "../../utils/timeFormat";
import { getZoneName, getZonePart } from "./formatters";
import { TIME_ZONE_DATA } from "./timeZoneData";

// The regions the "All time zones" list is grouped into, by IANA prefix.
export const TIME_ZONE_REGIONS = [
  { key: "africa", labelKey: "regionAfrica", prefixes: ["Africa"] },
  { key: "americas", labelKey: "regionAmericas", prefixes: ["America"] },
  { key: "asia", labelKey: "regionAsia", prefixes: ["Asia"] },
  { key: "europe", labelKey: "regionEurope", prefixes: ["Europe"] },
  { key: "oceania", labelKey: "regionOceania", prefixes: ["Australia", "Pacific"] },
  {
    key: "other",
    labelKey: "regionOther",
    prefixes: ["Atlantic", "Indian", "Antarctica", "Arctic", "UTC"],
  },
];

// Zones offered under "Recent" until the user has picked some of their own.
export const POPULAR_ZONES = [
  "Asia/Kolkata",
  "America/Los_Angeles",
  "America/New_York",
  "UTC",
  "Europe/Paris",
  "Europe/London",
  "Asia/Tokyo",
];

// Well-known cities for the popular zones, which a single city name (or the
// zone's own name) undersells.
const CURATED_CITIES = {
  "Asia/Kolkata": "New Delhi, Mumbai, Bangalore",
  "America/Los_Angeles": "Los Angeles, San Francisco",
  "America/New_York": "New York, Toronto",
  UTC: "Reykjavik, Accra",
  "Europe/Paris": "Paris, Berlin, Madrid",
};

const CITY_OVERRIDES = { "Asia/Kolkata": "New Delhi" };

// Chrome lists zones by legacy ids and people search by common names, so a
// search for "Kolkata" or "Kyiv" should still land on them.
const SEARCH_ALIASES = {
  "Asia/Kolkata": "calcutta mumbai delhi chennai bangalore india",
  "Europe/Kyiv": "kiev",
  "Asia/Ho_Chi_Minh": "saigon hanoi",
  "Asia/Yangon": "rangoon",
  "Asia/Kathmandu": "katmandu",
  "America/Sao_Paulo": "brasilia",
  "America/New_York": "eastern est edt",
  "America/Chicago": "central cst cdt",
  "America/Denver": "mountain mst mdt",
  "America/Los_Angeles": "pacific pst pdt",
  "Europe/London": "uk britain england gmt bst",
  UTC: "utc gmt universal coordinated",
};

const RECENT_KEY = "calendario_recent_time_zones";
const MAX_RECENT = 5;

export const getRegionKey = (id) => {
  const prefix = id.split("/")[0];
  return (
    TIME_ZONE_REGIONS.find((region) => region.prefixes.includes(prefix))?.key || "other"
  );
};

// "Asia/Kolkata" and "Asia/Calcutta" are the same zone; comparing by what the
// browser resolves them to keeps a selection recognisable whichever id it
// arrived under.
const canonicalIds = new Map();
export const getCanonicalZoneId = (id) => {
  if (!canonicalIds.has(id)) {
    let canonical = id;
    try {
      canonical = new Intl.DateTimeFormat("en", { timeZone: id }).resolvedOptions().timeZone;
    } catch {
      // Not a zone this browser knows; compare it as written.
    }
    canonicalIds.set(id, canonical);
  }
  return canonicalIds.get(id);
};

export const isSameZone = (a, b) =>
  Boolean(a) && Boolean(b) && getCanonicalZoneId(a) === getCanonicalZoneId(b);

// "gmt+05:30 +05:30 gmt+5:30 +5:30 gmt+5 +5", so a partial offset typed the
// way people write it finds the zone.
const getOffsetSearchText = (sign, hours, minutes) => {
  const unpadded = String(Number(hours));
  const variants = [`${hours}:${minutes}`, `${unpadded}:${minutes}`];
  if (minutes === "00") variants.push(unpadded, hours);
  return variants.flatMap((value) => [`gmt${sign}${value}`, `${sign}${value}`]).join(" ");
};

const buildZone = (id, countryCode, language, date, countryNames) => {
  const longOffset = getZonePart(id, "longOffset", "en", date) || "GMT";
  const offset = longOffset === "GMT" ? "GMT+00:00" : longOffset;
  const [, sign = "+", hours = "00", minutes = "00"] =
    offset.match(/GMT([+-])(\d{2}):(\d{2})/) || [];
  const name = getZoneName(id, language, date);
  const city = CITY_OVERRIDES[id] || id.split("/").pop().replaceAll("_", " ");
  const country = countryCode ? countryNames?.of(countryCode) || "" : "";

  return {
    id,
    city,
    country,
    name,
    offset: `(${offset})`,
    offsetMinutes: (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)),
    label: `(${offset}) ${name}`,
    subtitle: CURATED_CITIES[id] || [city, country].filter(Boolean).join(", "),
    searchText: `${city} ${country} ${id} ${name} ${SEARCH_ALIASES[id] || ""} ${getOffsetSearchText(sign, hours, minutes)}`
      .toLowerCase()
      .replaceAll("_", " "),
  };
};

// Building a label runs two Intl formatters per zone, so the ~420-entry list
// is built once per language and date (offsets follow daylight saving) and
// reused across opens.
const catalogs = new Map();
const getCatalog = (language, dateString) => {
  const key = `${language}|${dateString}`;
  if (!catalogs.has(key)) {
    const date = new Date(`${dateString}T12:00:00Z`);
    let countryNames = null;
    try {
      countryNames = new Intl.DisplayNames([language], { type: "region" });
    } catch {
      // No country names; the subtitle falls back to the city alone.
    }

    const list = [
      ...TIME_ZONE_DATA.split("|").filter(Boolean).map((entry) => entry.split(":")),
      ["UTC", ""],
    ]
      .map(([id, countryCode]) => buildZone(id, countryCode, language, date, countryNames))
      .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.city.localeCompare(b.city));

    catalogs.set(key, {
      list,
      byCanonicalId: new Map(list.map((zone) => [getCanonicalZoneId(zone.id), zone])),
      countryNames,
      date,
    });
  }
  return catalogs.get(key);
};

export const getTimeZones = (language, dateString) => getCatalog(language, dateString).list;

// Any zone id, including ones outside the list (the browser's own, which may
// use a legacy name).
export const getTimeZone = (id, language, dateString) => {
  const catalog = getCatalog(language, dateString);
  return (
    catalog.byCanonicalId.get(getCanonicalZoneId(id)) ||
    buildZone(id, "", language, catalog.date, catalog.countryNames)
  );
};

export const getSystemZone = getSystemTimeZone;

export const getRecentTimeZones = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(RECENT_KEY));
    return Array.isArray(stored) ? stored.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const rememberTimeZone = (id) => {
  try {
    const next = [id, ...getRecentTimeZones().filter((other) => !isSameZone(other, id))];
    localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, MAX_RECENT)));
  } catch {
    // Storage unavailable: the pick still applies, it just isn't remembered.
  }
};

export const matchesQuery = (zone, query) => {
  const needle = query.trim().toLowerCase();
  return !needle || zone.searchText.includes(needle);
};
