export { isUnauthorizedError } from './accountAuth';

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
