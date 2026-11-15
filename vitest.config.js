/* eslint-env node */
import { defineConfig } from "vitest/config";

// A zone with daylight saving, set before the test workers start, so month
// boundary tests are deterministic (and actually cross DST changes).
process.env.TZ = "America/New_York";

// Kept apart from vite.config.js so tests don't pull in the extension build.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.js"],
    // A local .env.local may point at the Calendario AI proxy; tests run as a
    // build without it (calendario.test.js stubs its own URL).
    env: { VITE_CALENDARIO_AI_URL: "" },
  },
});
