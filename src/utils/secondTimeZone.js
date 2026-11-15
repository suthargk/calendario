// The timeline's optional second time zone (Settings › Timeline): a time
// shown under each hour label, for someone who works with people elsewhere.

// The zones offered, roughly west to east. IANA ids, so DST is handled.
export const SECOND_ZONE_OPTIONS = [
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/Mexico_City",
  "America/New_York",
  "America/Toronto",
  "America/Halifax",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "UTC",
  "Europe/London",
  "Europe/Lisbon",
  "Africa/Lagos",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "Europe/Warsaw",
  "Africa/Johannesburg",
  "Africa/Cairo",
  "Europe/Athens",
  "Asia/Jerusalem",
  "Europe/Istanbul",
  "Africa/Nairobi",
  "Asia/Riyadh",
  "Europe/Moscow",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Singapore",
  "Asia/Manila",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Seoul",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

export const isValidZone = (zone) => {
  if (!zone || typeof zone !== "string") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

// "Los Angeles" from "America/Los_Angeles".
export const zoneCity = (zone) => (zone === "UTC" ? "UTC" : zone.split("/").pop().replace(/_/g, " "));

// "GMT-8" / "GMT+5:30" for `zone` at `date`.
export const zoneOffset = (zone, date = new Date(), locale = "en") => {
  try {
    return (
      new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "shortOffset" })
        .formatToParts(date)
        .find((part) => part.type === "timeZoneName")?.value || ""
    );
  } catch {
    return "";
  }
};

// The time `date` reads as in `zone`: "5:30 AM", or "05:30" in 24-hour time.
export const formatInZone = (date, zone, timeFormat = "12", locale = "en") =>
  new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    hour: "numeric",
    minute: "2-digit",
    hour12: timeFormat !== "24",
  }).format(date);
