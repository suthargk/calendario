import { useMemo } from "react";

// Buckets the flat `sources` list (one entry per calendar) by provider into
// account-level summary groups, plus the aggregate counts the header/summary
// card render off of.
export default function useSearchProgressGroups(sources, googleEmail, outlookEmail, zoomEmail) {
  return useMemo(() => {
    const done = sources.filter(
      (source) => source.status !== "pending",
    ).length;
    const failed = sources.filter(
      (source) => source.status === "error",
    ).length;
    const googleSources = sources.filter(
      (source) => source.provider === "google",
    );
    const outlookSources = sources.filter(
      (source) => source.provider === "outlook",
    );
    const zoomSources = sources.filter(
      (source) => source.provider === "zoom",
    );
    const totalEvents = sources.reduce(
      (sum, source) => sum + (source.status === "done" ? source.count : 0),
      0,
    );
    return {
      doneCount: done,
      failedCount: failed,
      isLoading: done < sources.length,
      groups: [
        googleSources.length
          ? { provider: "google", email: googleEmail, sources: googleSources }
          : null,
        outlookSources.length
          ? {
              provider: "outlook",
              email: outlookEmail,
              sources: outlookSources,
            }
          : null,
        zoomSources.length
          ? { provider: "zoom", email: zoomEmail, sources: zoomSources }
          : null,
      ].filter(Boolean),
      totalEventsFound: totalEvents,
    };
  }, [sources, googleEmail, outlookEmail, zoomEmail]);
}
