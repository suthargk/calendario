import { useMemo } from "react";

// Buckets the flat `sources` list (one entry per calendar) into one summary
// group per connected account — several Google/Outlook/Zoom accounts each
// get their own — plus the aggregate counts the header/summary card render
// off of.
export default function useSearchProgressGroups(sources) {
  return useMemo(() => {
    const done = sources.filter(
      (source) => source.status !== "pending",
    ).length;
    const failed = sources.filter(
      (source) => source.status === "error",
    ).length;
    const totalEvents = sources.reduce(
      (sum, source) => sum + (source.status === "done" ? source.count : 0),
      0,
    );

    const groupsByAccount = new Map();
    sources.forEach((source) => {
      if (!groupsByAccount.has(source.accountKey)) {
        groupsByAccount.set(source.accountKey, {
          key: source.accountKey,
          provider: source.provider,
          email: source.email,
          sources: [],
        });
      }
      groupsByAccount.get(source.accountKey).sources.push(source);
    });

    return {
      doneCount: done,
      failedCount: failed,
      isLoading: done < sources.length,
      groups: [...groupsByAccount.values()],
      totalEventsFound: totalEvents,
    };
  }, [sources]);
}
