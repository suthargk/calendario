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
  if (status >= 400 && status < 500 && apiMessage) return { message: apiMessage };
  if (!error?.response) return { key: "createEventOffline" };
  return { key: fallbackKey };
};

export default function useCreateEventSubmit({ form, currentAccount, onCreated }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const submit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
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
      onCreated(event, { attachmentsFailed });
    } catch (error) {
      console.log("Unable to create event:", error);
      setSubmitError(getSubmitError(error));
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError };
}
