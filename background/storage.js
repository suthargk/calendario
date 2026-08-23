/* exported getStorageValue */
const getStorageValue = (key, fallback) =>
  new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => {
      resolve(
        Object.prototype.hasOwnProperty.call(result, key)
          ? result[key]
          : fallback,
      );
    });
  });
