import { toDayjs } from "./createEventForm";

// Saved event templates ("1:1 — 30 min, Meet, 10-minute reminder"): the
// fields a new event starts with, kept on this device in localStorage like
// the other create-sheet preferences. Applied with applyPrefill.
export const TEMPLATES_STORAGE_KEY = "event_templates";
export const MAX_TEMPLATES = 8;

const read = () => {
  try {
    const list = JSON.parse(localStorage.getItem(TEMPLATES_STORAGE_KEY));
    return Array.isArray(list) ? list.filter((item) => item && item.id && item.name && item.fields) : [];
  } catch {
    return [];
  }
};

const write = (list) => {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked: the template just isn't kept.
  }
  return list;
};

export const getTemplates = read;

// What a template keeps from a form: everything about the meeting except
// when it is, and the calendar (which may not be connected next time).
export const templateFromForm = (form) => {
  const minutes = toDayjs(form.endDate, form.endTime).diff(toDayjs(form.startDate, form.startTime), "minute");
  return {
    title: form.title.trim(),
    location: form.location || "",
    description: form.description || "",
    addMeet: Boolean(form.addMeet),
    addTeamsMeeting: Boolean(form.addTeamsMeeting),
    guests: (form.guests || []).map(({ email, name, optional, photoUrl }) => ({ email, name, optional, photoUrl })),
    reminders: Array.isArray(form.reminders) ? form.reminders : null,
    eventType: form.provider === "google" ? form.eventType || "default" : "default",
    autoDecline: Boolean(form.autoDecline),
    declineMessage: form.declineMessage || "",
    ...(form.allDay ? { allDay: true } : { durationMinutes: minutes > 0 ? minutes : 60 }),
  };
};

// Saves `form` as a template named after its title, replacing one of the
// same name. The newest goes first; the oldest drops off past MAX_TEMPLATES.
export const saveTemplate = (form) => {
  const fields = templateFromForm(form);
  if (!fields.title) return read();
  const others = read().filter((item) => item.name.toLowerCase() !== fields.title.toLowerCase());
  return write([{ id: `tpl-${Date.now()}`, name: fields.title, fields }, ...others].slice(0, MAX_TEMPLATES));
};

export const removeTemplate = (id) => write(read().filter((item) => item.id !== id));
