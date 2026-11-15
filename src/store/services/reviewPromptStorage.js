import { markStatus } from "../../utils/reviewPrompt";
import { isEdge } from "../../utils/platform";

const REVIEW_PROMPT_KEY = "review_prompt";

// chrome.storage.sync so an answer given on one machine holds on the user's
// other Chrome profiles too; local where sync isn't there (the dev stub).
const area = () => {
  if (typeof chrome === "undefined" || !chrome.storage) return null;
  return chrome.storage.sync || chrome.storage.local || null;
};

export const getReviewPromptState = () =>
  new Promise((resolve) => {
    const storage = area();
    if (!storage) {
      resolve(null);
      return;
    }
    storage.get([REVIEW_PROMPT_KEY], (result) => {
      resolve(result?.[REVIEW_PROMPT_KEY] || null);
    });
  });

export const setReviewPromptState = (state) =>
  new Promise((resolve) => {
    const storage = area();
    if (!storage) {
      resolve();
      return;
    }
    storage.set({ [REVIEW_PROMPT_KEY]: state }, () => resolve());
  });

// "rated" or "declined": either way the card never comes back.
export const setReviewPromptStatus = async (status) => {
  const state = await getReviewPromptState();
  await setReviewPromptState(markStatus(state, status, Date.now()));
};

// The extension ID is pinned by the manifest's `key`, so an unpacked build
// links to the same listing as the published one. Edge installs come from
// Edge Add-ons, which has its own ID and page.
export const getReviewUrl = () =>
  isEdge()
    ? `https://microsoftedge.microsoft.com/addons/detail/${chrome.runtime.id}`
    : `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews`;
