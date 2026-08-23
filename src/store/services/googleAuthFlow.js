import { getChromeAuthToken, removeCachedChromeToken } from './googleChromeIdentity';
import { getStoredToken, setStoredToken } from './googleTokenStorage';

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
 * Authenticate user using Chrome Identity API.
 *
 * We rely solely on chrome.identity.getAuthToken here. It requires the
 * manifest's oauth2.client_id to be a "Chrome Extension"-type OAuth client
 * registered against this extension's ID, and in return Chrome owns the
 * refresh grant and silently mints fresh access tokens forever (see
 * refreshAccessToken / checkAuthStatus in googleAuthStatus.js).
 *
 * We intentionally do NOT fall back to launchWebAuthFlow with
 * response_type=token: that implicit flow returns an access token with no
 * refresh token, so the session dies the moment the token expires (~1h) and
 * the app signs the user out. A failure here almost always means the OAuth
 * client is the wrong type (e.g. "Web application") or isn't registered for
 * this extension ID — surface it instead of masking it with a doomed session.
 */
export const authenticateUser = async () => {
  const accessToken = await getChromeAuthToken({ interactive: true });
  await setStoredToken(accessToken);
  return accessToken;
};

export const refreshAccessToken = async () => {
  const storedToken = await getStoredToken();
  await removeCachedChromeToken(storedToken);

  const freshToken = await getChromeAuthToken({ interactive: false });
  await setStoredToken(freshToken);

  return freshToken;
};
