import axios from "axios";

import { readFileAsBase64 } from "../../utils/eventAttachments";
import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { GRAPH_BASE } from "./outlookHelpers";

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

export const fetchOutlookEventAttachments = async (eventId, accountId = DEFAULT_ACCOUNT_ID) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}/attachments`, {
      headers: getAuthHeaders("outlook", accountId),
    });

  try {
    const res = await request();
    return (res.data.value || []).map(normalizeOutlookAttachment);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry("outlook", accountId, request);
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

// Adds uploaded files to an event that was just created — Graph has no way to
// attach them in the create call itself. Stops at the first failure.
export const addOutlookEventAttachments = async (eventId, files, accountId = DEFAULT_ACCOUNT_ID) => {
  for (const file of files) {
    const body = {
      "@odata.type": "#microsoft.graph.fileAttachment",
      name: file.name,
      contentType: file.type || "application/octet-stream",
      contentBytes: await readFileAsBase64(file),
    };
    const request = () =>
      axios.post(`${GRAPH_BASE}/me/events/${eventId}/attachments`, body, {
        headers: getAuthHeaders("outlook", accountId),
      });

    try {
      await request();
    } catch (error) {
      if (!isUnauthorizedError(error)) throw error;
      await refreshAuthAndRetry("outlook", accountId, request);
    }
  }
};
