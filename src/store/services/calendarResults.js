// Combines one request per calendar of an account. A calendar the provider
// won't serve (Outlook's Birthdays or a holiday calendar, a shared calendar
// whose access was removed) is left out instead of failing the whole
// account — that only happens when every calendar failed, or when
// `isFatal` says the error is the account's (sign-in) or the caller's (abort).
export const settleCalendars = async (requests, isFatal) => {
  const results = await Promise.allSettled(requests);
  const failed = results.filter((result) => result.status === "rejected");
  const fatal = failed.find((result) => isFatal(result.reason));
  if (fatal) throw fatal.reason;
  if (failed.length && failed.length === results.length) throw failed[0].reason;
  failed.forEach((result) => console.log("Skipped a calendar that couldn't be fetched:", result.reason));
  return results.filter((result) => result.status === "fulfilled").flatMap((result) => result.value);
};
