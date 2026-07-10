/**
 * Google OAuth service for Chrome Extension
 * Uses Chrome Identity API for OAuth2 flow
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to Google Cloud Console (https://console.cloud.google.com/)
 * 2. Create a new project or select an existing one
 * 3. Enable Google Calendar API
 * 4. Go to "Credentials" and create an OAuth 2.0 Client ID
 * 5. Application type: Chrome App
 * 6. Copy your Client ID
 * 7. Add the Client ID to manifest.json (in the "oauth2.client_id" field)
 * 8. In Google Cloud Console, add the redirect URI:
 *    - The redirect URI is: chrome-extension://YOUR_EXTENSION_ID/
 *    - You can get your extension ID after loading the extension in Chrome
 *    - Or use: chrome.identity.getRedirectURL() to get it programmatically
 */

/**
 * Get the OAuth2 redirect URL for Chrome extension
 */
const ACCESS_TOKEN_KEY = "google_access_token";

const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

const getRedirectURL = () => {
  return chrome.identity.getRedirectURL();
};

/**
 * Build the OAuth2 authorization URL
 */
const buildAuthURL = (clientId, redirectURI, scopes) => {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "token",
    scope: scopes.join(" "),
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
};

/**
 * Extract access token from the redirect URL
 */
const extractAccessToken = (redirectURL) => {
  try {
    const url = new URL(redirectURL);
    const hash = url.hash.substring(1); // Remove the '#' character
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    const error = params.get("error");

    if (error) {
      throw new Error(`OAuth error: ${error}`);
    }

    return accessToken;
  } catch (error) {
    console.error("Error extracting access token:", error);
    throw error;
  }
};

/**
 * Get user info from Google API using access token
 */
export const getUserInfo = async (accessToken) => {
  try {
    const response = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Failed to fetch user info (${response.status}): ${body}`
      );
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching user info:", error);
    throw error;
  }
};

/**
 * Get client ID from manifest
 */
const getClientId = () => {
  try {
    const manifest = chrome.runtime.getManifest();
    const clientId = manifest.oauth2?.client_id;

    if (!clientId) {
      throw new Error(
        "Google Client ID not found in manifest.json. Please add it to the oauth2.client_id field."
      );
    }

    return clientId;
  } catch (error) {
    console.error("Error getting client ID from manifest:", error);
    throw error;
  }
};

const getChromeAuthToken = ({ interactive = false } = {}) => {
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

const removeCachedChromeToken = (token) => {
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

/**
 * Authenticate user using Chrome Identity API
 */
export const authenticateUser = async () => {
  try {
    const accessToken = await getChromeAuthToken({ interactive: true });
    await setStoredToken(accessToken);
    return accessToken;
  } catch (identityError) {
    console.warn(
      "chrome.identity.getAuthToken failed, falling back to web auth flow:",
      identityError
    );
  }

  return new Promise((resolve, reject) => {
    try {
      // Get client ID from manifest
      const clientId = getClientId();

      const redirectURI = getRedirectURL();
      const scopes = [
        "https://www.googleapis.com/auth/calendar",
        "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/userinfo.profile",
      ];
      const authURL = buildAuthURL(clientId, redirectURI, scopes);

      // Debug logging - remove in production
      console.log("OAuth Debug Info:");
      console.log("Client ID:", clientId);
      console.log("Redirect URI:", redirectURI);
      console.log("Auth URL:", authURL);
      console.log(
        "⚠️ Make sure this redirect URI is added in Google Cloud Console!"
      );

      // Launch the OAuth flow
      chrome.identity.launchWebAuthFlow(
        {
          url: authURL,
          interactive: true,
        },
        (redirectURL) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }

          if (!redirectURL) {
            reject(new Error("Authentication cancelled or failed"));
            return;
          }

          try {
            const accessToken = extractAccessToken(redirectURL);
            setStoredToken(accessToken).then(() => resolve(accessToken));
          } catch (error) {
            reject(error);
          }
        }
      );
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * Storage helpers using chrome.storage (more reliable than localStorage in extensions)
 */
const getStoredToken = async () => {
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

const removeStoredToken = async () => {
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

export const refreshAccessToken = async () => {
  const storedToken = await getStoredToken();
  await removeCachedChromeToken(storedToken);

  const freshToken = await getChromeAuthToken({ interactive: false });
  await setStoredToken(freshToken);

  return freshToken;
};

/**
 * Check if user is authenticated and silently refresh the token when possible.
 */
export const checkAuthStatus = async () => {
  try {
    console.log("Checking auth status...");

    try {
      const freshToken = await getChromeAuthToken({ interactive: false });
      await setStoredToken(freshToken);
      console.log("Found Google auth token from Chrome Identity");
      return { isSignedIn: true, accessToken: freshToken };
    } catch (identityError) {
      console.warn("Silent Google token check failed:", identityError);
    }

    // Try chrome.storage first
    let storedToken = null;

    if (chrome.storage && chrome.storage.local) {
      try {
        const result = await new Promise((resolve, reject) => {
          chrome.storage.local.get([ACCESS_TOKEN_KEY], (result) => {
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve(result);
            }
          });
        });
        storedToken = result[ACCESS_TOKEN_KEY] || null;
        console.log(
          "Token from chrome.storage:",
          storedToken ? "Found" : "Not found"
        );
      } catch (storageError) {
        console.warn("Error reading from chrome.storage:", storageError);
        // Fallback to localStorage
        storedToken = localStorage.getItem(ACCESS_TOKEN_KEY);
        console.log(
          "Fell back to localStorage:",
          storedToken ? "Found" : "Not found"
        );
      }
    } else {
      // Fallback to localStorage
      storedToken = localStorage.getItem(ACCESS_TOKEN_KEY);
      console.log("Using localStorage:", storedToken ? "Found" : "Not found");
    }

    if (!storedToken) {
      console.log("No stored token found - user not signed in");
      return { isSignedIn: false, accessToken: null };
    }

    console.log("Found stored token - user is signed in");
    // Return the token - don't validate it here
    // If it's invalid, the API calls will fail and we can handle that
    return { isSignedIn: true, accessToken: storedToken };
  } catch (error) {
    console.error("Error checking auth status:", error);
    // On error, check localStorage as last resort
    const fallbackToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (fallbackToken) {
      console.log("Using fallback token from localStorage");
      return { isSignedIn: true, accessToken: fallbackToken };
    }
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the user
 */
export const signOut = async () => {
  try {
    // Get token before removing it
    const storedToken = await getStoredToken();

    await removeCachedChromeToken(storedToken);

    // Remove stored access token
    await removeStoredToken();

    // Optionally, revoke the token with Google
    if (storedToken) {
      try {
        await fetch(
          `https://accounts.google.com/o/oauth2/revoke?token=${storedToken}`
        );
      } catch (revokeError) {
        // Ignore revoke errors, token is already removed
        console.warn("Failed to revoke token:", revokeError);
      }
    }

    return true;
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
};
