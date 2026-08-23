import { SET_USER_AUTH } from '../actions';
import store from '../reducers';
import { clearStoredAuth, refreshAccessToken } from './googleAuth';

export const isUnauthorizedError = (error) => error.response && error.response.status === 401;

export const isRateLimitError = (error) => {
  const status = error.response?.status;
  if (status === 429) return true;
  if (status !== 403) return false;
  const reason = error.response?.data?.error?.errors?.[0]?.reason;
  return reason === "rateLimitExceeded" || reason === "userRateLimitExceeded";
};

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Google's Calendar API enforces a per-user QPS/burst limit that a batch of
// concurrent requests (e.g. patching every occurrence of a recurring event)
// can easily blow past. Retry those with exponential backoff instead of
// letting the whole batch fail.
export const withRateLimitRetry = async (request, retries = 5, attempt = 0) => {
  try {
    return await request();
  } catch (error) {
    if (isRateLimitError(error) && attempt < retries) {
      await sleep(500 * 2 ** attempt + Math.random() * 250);
      return withRateLimitRetry(request, retries, attempt + 1);
    }
    throw error;
  }
};

export const signOutAfterAuthFailure = async () => {
  await clearStoredAuth();
  store.dispatch({
    type: SET_USER_AUTH,
    payload: {
      isSignedIn: false,
      access_token: null,
    },
  });
};

export const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_USER_AUTH,
    payload: {
      isSignedIn: true,
      access_token: accessToken,
    },
  });

  return request();
};

export const getEnabledCalendarIds = () => {
  const { enabledIds } = store.getState().calendars;
  return enabledIds.length ? enabledIds : ["primary"];
};
