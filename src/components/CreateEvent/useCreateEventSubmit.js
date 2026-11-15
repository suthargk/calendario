import { useState } from "react";

import {
  addOutlookEventAttachments,
  createGoogleEvent,
  createOutlookEvent,
  uploadFilesToDrive,
} from "../../store/services";
import { supportsAttachments } from "./calendarAccounts";
import { buildGoogleEventRequest } from "./createEventPayload";
import { buildOutlookEventRequest } from "./outlookEventPayload";

// The provider's own message is the most useful thing to show for a 4xx (an
// invalid attendee, a read-only calendar) — Google and Graph both put it at
// error.response.data.error.message; anything else gets a generic one.
export const getSubmitError = (error, fallbackKey = "createEventFailed") => {
  const status = error?.response?.status;
  const apiMessage = error?.response?.data?.error?.message;

  if (error?.submitKey) return { key: error.submitKey };
  // Personal Google accounts, and calendars other than the primary one,
  // can't hold Focus time / Out of office. Google's own words go along
  // (`detail`), so a different problem with the request isn't hidden.
  if (status === 400 && /focus ?time|out ?of ?office|eventType/i.test(apiMessage || "")) {
    return { key: "eventTypeNotAvailable", detail: apiMessage };
  }
  if (status >= 400 && status < 500 && apiMessage) return { message: apiMessage };
  if (!error?.response) return { key: "createEventOffline" };
  return { key: fallbackKey };
};

// Creates the event a create form describes. Resolves { event,
// attachmentsFailed }; rejects when the provider refuses. Shared by the
// create sheet and Ask.
export const createEventFromForm = async (form, currentAccount) => {
  let event;
  let attachmentsFailed = false;
  const { accountId } = form;
  const files = supportsAttachments(form) ? form.attachments.map(({ file }) => file) : [];
  if (form.provider === "outlook") {
    const calendar = (currentAccount?.allCalendars || []).find((c) => c.id === form.calendarId);
    const supportsTeamsForBusiness = (calendar?.allowedOnlineMeetingProviders || []).includes(
      "teamsForBusiness",
    );
    event = await createOutlookEvent({
      ...buildOutlookEventRequest(form, { supportsTeamsForBusiness }),
      accountId,
    });
    // Graph attaches files to an event that already exists. If that
    // fails the event is still there, so the sheet closes rather than
    // inviting a retry that would create a duplicate.
    if (files.length) {
      try {
        await addOutlookEventAttachments(event.id, files, accountId);
      } catch (attachError) {
        console.log("Unable to attach files to Outlook event:", attachError);
        attachmentsFailed = true;
      }
    }
  } else {
    // Uploaded first, so a failed upload leaves no half-made event behind.
    const attachments = files.length ? await uploadFilesToDrive(files) : [];
    event = await createGoogleEvent({ ...buildGoogleEventRequest(form, attachments), accountId });
  }
  return { event, attachmentsFailed };
};

export default function useCreateEventSubmit({ form, currentAccount, onCreated }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const submit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const { event, attachmentsFailed } = await createEventFromForm(form, currentAccount);
      onCreated(event, { attachmentsFailed });
    } catch (error) {
      console.log("Unable to create event:", error);
      setSubmitError(getSubmitError(error));
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError };
}
