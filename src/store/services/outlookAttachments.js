import axios from "axios";

import { getOutlookRequestHeaders } from "./axios";
import { GRAPH_BASE, isUnauthorizedError, refreshAuthAndRetry } from "./outlookHelpers";

// Graph's calendarView response only ever carries the `hasAttachments` flag
// on the event itself — the attachment list is a separate resource that has
// to be fetched per event, unlike Google's, which is inlined on the event.
const normalizeOutlookAttachment = (attachment) => {
  const isReference =
    attachment["@odata.type"] === "#microsoft.graph.referenceAttachment";

  return {
    fileId: attachment.id,
    title: attachment.name,
    contentType: attachment.contentType,
    // Graph reports attachment size directly; Google's Calendar API has no
    // equivalent field on its attachment resource at all.
    size: typeof attachment.size === "number" ? attachment.size : null,
    // Reference attachments (e.g. a shared OneDrive link) have a normal
    // browsable URL; file attachments only ever come back as inline base64
    // (contentBytes), which callers must turn into a downloadable blob.
    fileUrl: isReference ? attachment.sourceUrl : null,
    contentBytes: isReference ? null : attachment.contentBytes,
  };
};

export const fetchOutlookEventAttachments = async (eventId) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}/attachments`, {
      headers: getOutlookRequestHeaders(),
    });

  try {
    const res = await request();
    return (res.data.value || []).map(normalizeOutlookAttachment);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        return (res.data.value || []).map(normalizeOutlookAttachment);
      } catch (refreshError) {
        console.log(
          "Unable to refresh Outlook token while fetching attachments:",
          refreshError,
        );
        return [];
      }
    }

    console.log("Unable to fetch Outlook attachments:", error);
    return [];
  }
};
