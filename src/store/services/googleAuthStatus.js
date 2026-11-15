import { forgetWebIdentity, getChromeAuthToken, removeCachedChromeToken } from './googleChromeIdentity';
import { resetPeopleAccess } from './googlePeople';
import { ACCESS_TOKEN_KEY, getStoredToken, removeStoredToken, setStoredToken } from './googleTokenStorage';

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
    await forgetWebIdentity();
    // The contacts token is cached separately and dies with the revoke below.
    await resetPeopleAccess();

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
