import { useState } from "react";

import {
  addOutlookEventAttachments,
  deleteOutlookEventAttachments,
  fetchEventForEdit,
  updateGoogleEvent,
  updateOutlookEvent,
  uploadFilesToDrive,
} from "../../store/services";
import { supportsAttachments } from "./calendarAccounts";
import {
  buildGoogleEventPatch,
  buildOutlookEventPatch,
  getRemovedAttachments,
  readEventTimes,
} from "./editEventForm";
import { getSubmitError } from "./useCreateEventSubmit";

// Saves an edit: `editing` is { event, full, initialForm } (the list's copy,
// the provider's full record, the form it was opened with) and `form` the
// changed form. `scope` is "this" (just this occurrence, or the event itself
// when it doesn't repeat) or "all" (every occurrence of its series, patched
// on the series master). Resolves { attachmentsFailed }; rejects when the
// provider refuses. Shared by the edit sheet and Ask.
export const saveEventEdit = async ({ form, editing, currentAccount, scope = "this" }) => {
  const { event, full, initialForm } = editing;
  const { provider, accountId, calendarId } = form;
  const isSeries = scope === "all" && Boolean(event.recurringEventId);
  const eventId = isSeries ? event.recurringEventId : event.id;

  // The series master holds the series' own first occurrence and guest
  // list, which "all events" is applied to.
  const master = isSeries ? await fetchEventForEdit({ provider, eventId, calendarId, accountId }) : null;
  const series = master ? readEventTimes(provider, master) : null;
  const files = supportsAttachments(form) ? form.attachments.map(({ file }) => file) : [];
  let attachmentsFailed = false;

  if (provider === "outlook") {
    const calendar = (currentAccount?.allCalendars || []).find((c) => c.id === calendarId);
    const { body } = buildOutlookEventPatch(initialForm, form, {
      series,
      supportsTeamsForBusiness: (calendar?.allowedOnlineMeetingProviders || []).includes("teamsForBusiness"),
    });
    if (Object.keys(body).length) await updateOutlookEvent({ eventId, body, accountId });
    // As when creating: the changes are saved by now, so a failed
    // upload or removal is reported rather than retried.
    try {
      // An occurrence's attachment ids are its own, so "all events"
      // removes the master's files of the same name instead.
      const removed = getRemovedAttachments(initialForm, form);
      const removedIds = master
        ? (master.attachments || [])
            .filter(({ name }) => removed.some((file) => file.name === name))
            .map(({ id }) => id)
        : removed.map(({ id }) => id);
      if (removedIds.length) await deleteOutlookEventAttachments(eventId, removedIds, accountId);
      if (files.length) await addOutlookEventAttachments(eventId, files, accountId);
    } catch (attachError) {
      console.log("Unable to update Outlook event attachments:", attachError);
      attachmentsFailed = true;
    }
  } else {
    // Uploaded first, so a failed upload leaves the event untouched.
    const attachments = files.length ? await uploadFilesToDrive(files) : [];
    const request = buildGoogleEventPatch(initialForm, form, {
      full: master || full,
      series,
      attachments,
    });
    if (Object.keys(request.body).length) {
      await updateGoogleEvent({ calendarId, eventId, ...request, accountId });
    }
  }

  return { attachmentsFailed };
};

// The edit sheet's save, with its submitting and error state.
export default function useEditEventSubmit({ form, editing, currentAccount, onSaved }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const submit = async (scope = "this") => {
    if (isSubmitting || !editing) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      onSaved(await saveEventEdit({ form, editing, currentAccount, scope }));
    } catch (error) {
      console.log("Unable to update event:", error);
      setSubmitError(getSubmitError(error, "updateEventFailed"));
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError };
}
