// Google token storage/refresh via chrome.identity.getAuthToken — Chrome
// owns the refresh grant here, so there's no PKCE/authorization-code flow
// to hand-roll (contrast with Outlook/Zoom below, which have no
// chrome.identity equivalent).
/* exported getStoredToken, setStoredToken, removeCachedToken, getAuthToken */

const getStoredToken = () =>
  new Promise((resolve) => {
    chrome.storage.local.get([ACCESS_TOKEN_KEY], (result) => {
      resolve(result[ACCESS_TOKEN_KEY] || null);
    });
  });

const setStoredToken = (token) =>
  new Promise((resolve) => {
    chrome.storage.local.set({ [ACCESS_TOKEN_KEY]: token }, () => resolve());
  });

const removeCachedToken = (token) =>
  new Promise((resolve) => {
    if (!token || !chrome.identity?.removeCachedAuthToken) {
      resolve();
      return;
    }
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });

const getAuthToken = ({ interactive = false } = {}) =>
  new Promise((resolve, reject) => {
    if (!chrome.identity?.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(chrome.runtime.lastError || new Error("No token returned"));
        return;
      }
      resolve(token);
    });
  });
