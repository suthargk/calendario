import { useEffect, useState } from "react";

// Re-renders every 30s so "Last synced 5 minutes ago" labels stay current.
export default function useRelativeTimeTick() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 30000);
    return () => clearInterval(interval);
  }, []);
}
