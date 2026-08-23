export const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

export const getChromeAuthToken = ({ interactive = false } = {}) => {
  return new Promise((resolve, reject) => {
    if (!hasChromeIdentity() || !chrome.identity.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }

    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!token) {
        reject(new Error("Google did not return an access token"));
        return;
      }

      resolve(token);
    });
  });
};

export const removeCachedChromeToken = (token) => {
  return new Promise((resolve) => {
    if (!token || !hasChromeIdentity() || !chrome.identity.removeCachedAuthToken) {
      resolve();
      return;
    }

    chrome.identity.removeCachedAuthToken({ token }, () => {
      resolve();
    });
  });
};
