import { useState } from "react";

import { createGoogleEvent } from "../../store/services";
import { buildGoogleEventRequest } from "./createEventPayload";

// Google's own message is the most useful thing to show for a 4xx (an
// invalid attendee, a read-only calendar); anything else gets a generic one.
const getSubmitError = (error) => {
  const status = error?.response?.status;
  const apiMessage = error?.response?.data?.error?.message;

  if (status >= 400 && status < 500 && apiMessage) return { message: apiMessage };
  if (!error?.response) return { key: "createEventOffline" };
  return { key: "createEventFailed" };
};

export default function useCreateEventSubmit({ form, onCreated }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const submit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const event = await createGoogleEvent(buildGoogleEventRequest(form));
      onCreated(event);
    } catch (error) {
      console.log("Unable to create event:", error);
      setSubmitError(getSubmitError(error));
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, submitError };
}
