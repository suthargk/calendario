export const pad = (n) => String(n).padStart(2, "0");

// "18:05" <-> the pieces a 12- or 24-hour picker edits.
export const toParts = (time, is24Hour) => {
  const [hour, minute] = time.split(":").map(Number);
  if (is24Hour) return { hour, minute, period: null };
  return { hour: hour % 12 || 12, minute, period: hour >= 12 ? "PM" : "AM" };
};

export const toTime = ({ hour, minute, period }, is24Hour) => {
  const hour24 = is24Hour ? hour : (hour % 12) + (period === "PM" ? 12 : 0);
  return `${pad(hour24)}:${pad(minute)}`;
};
