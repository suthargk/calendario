/**
 * Storage helpers using chrome.storage (more reliable than localStorage in
 * extensions), with a localStorage fallback/backup on every write.
 */
export const ACCESS_TOKEN_KEY = "google_access_token";

export const getStoredToken = async () => {
  try {
    if (chrome.storage && chrome.storage.local) {
      const result = await new Promise((resolve, reject) => {
        chrome.storage.local.get([ACCESS_TOKEN_KEY], (result) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result);
          }
        });
      });
      return result[ACCESS_TOKEN_KEY] || null;
    }
  } catch (error) {
    console.warn(
      "Error reading from chrome.storage, using localStorage:",
      error
    );
  }
  // Fallback to localStorage
  return localStorage.getItem(ACCESS_TOKEN_KEY);
};

export const setStoredToken = async (token) => {
  // Always store in localStorage as backup
  if (token) {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  }

  // Also try chrome.storage
  if (chrome.storage && chrome.storage.local) {
    try {
      await new Promise((resolve, reject) => {
        chrome.storage.local.set({ [ACCESS_TOKEN_KEY]: token }, () => {
          if (chrome.runtime.lastError) {
            console.warn(
              "Error writing to chrome.storage:",
              chrome.runtime.lastError
            );
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        });
      });
      console.log("Token stored in chrome.storage");
    } catch (error) {
      console.warn(
        "Failed to store in chrome.storage, using localStorage only:",
        error
      );
    }
  }
};

export const removeStoredToken = async () => {
  // Always remove from localStorage
  localStorage.removeItem(ACCESS_TOKEN_KEY);

  // Also try chrome.storage
  if (chrome.storage && chrome.storage.local) {
    try {
      await new Promise((resolve, reject) => {
        chrome.storage.local.remove([ACCESS_TOKEN_KEY], () => {
          if (chrome.runtime.lastError) {
            console.warn(
              "Error removing from chrome.storage:",
              chrome.runtime.lastError
            );
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        });
      });
    } catch (error) {
      console.warn("Failed to remove from chrome.storage:", error);
    }
  }
};

export const clearStoredAuth = async () => {
  await removeStoredToken();
};
