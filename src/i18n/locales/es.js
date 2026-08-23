import esCore from "./esCore";
import esExtra from "./esExtra";

// Split into esCore/esExtra to stay under the per-file line budget; merged
// back here since pt.js/it.js both build on top of the full Spanish
// dictionary (`{ ...es, ...overrides }`).
export default { ...esCore, ...esExtra };
