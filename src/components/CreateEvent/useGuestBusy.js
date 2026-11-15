import { useEffect, useMemo, useState } from "react";

import dayjs from "dayjs";

import { fetchGuestBusy } from "../../store/services/guestFreeBusy";
import { fill } from "./repeatLabels";

const MINUTE_MS = 60000;
const DAY_MINUTES = 1440;

// The guests' busy times on the form's start day, shaped like useDayAgenda's
// items (so suggestions and the day preview treat them alike), plus who
// could and couldn't be checked. Only asked while the "Find a time" page is
// open; nothing about the guests' meetings comes back, only when they are.
export default function useGuestBusy({ form, currentAccount, t }) {
  const selfEmail = (currentAccount?.email || "").toLowerCase();
  const guests = form.guests.filter((guest) => guest.email && guest.email.toLowerCase() !== selfEmail);
  const emails = guests.map((guest) => guest.email);
  const key = [form.provider, form.accountId, form.startDate, form.timeZone, ...emails].join("|");
  const [state, setState] = useState({ key: null, status: "idle", people: [] });

  useEffect(() => {
    if (!emails.length || !currentAccount) {
      setState({ key, status: "idle", people: [] });
      return undefined;
    }
    let cancelled = false;
    setState((current) => ({ key, status: "loading", people: current.key === key ? current.people : [] }));
    const dayStart = dayjs.tz(form.startDate, form.timeZone).startOf("day");
    fetchGuestBusy({
      provider: form.provider,
      accountId: form.accountId,
      emails,
      timeMin: dayStart.valueOf(),
      timeMax: dayStart.add(1, "day").valueOf(),
    })
      .then((people) => !cancelled && setState({ key, status: "ready", people }))
      .catch(() => !cancelled && setState({ key, status: "failed", people: [] }));
    return () => {
      cancelled = true;
    };
    // `key` covers everything the request depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return useMemo(() => {
    const nameOf = (email) => guests.find((guest) => guest.email.toLowerCase() === email.toLowerCase())?.name || email;
    const dayStartMs = dayjs.tz(form.startDate, form.timeZone).startOf("day").valueOf();
    const dayEndMs = dayStartMs + DAY_MINUTES * MINUTE_MS;
    const items = state.people.flatMap((person) =>
      person.busy
        .filter((span) => span.startMs < dayEndMs && span.endMs > dayStartMs)
        .map((span, index) => ({
          id: `guest:${person.email}:${index}`,
          title: fill(t("guestBusy"), { name: nameOf(person.email) }),
          startMs: span.startMs,
          endMs: span.endMs,
          startMin: Math.max(0, (span.startMs - dayStartMs) / MINUTE_MS),
          endMin: Math.min(DAY_MINUTES, (span.endMs - dayStartMs) / MINUTE_MS),
          isGuest: true,
        })),
    );
    return {
      status: state.status,
      hasGuests: emails.length > 0,
      checked: state.people.filter((person) => person.available).map((person) => nameOf(person.email)),
      unavailable: state.people.filter((person) => !person.available).map((person) => nameOf(person.email)),
      items,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, form.startDate, form.timeZone, t]);
}
