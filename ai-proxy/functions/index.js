import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineInt, defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";

import { createGemini } from "./src/gemini.js";
import { createFeedbackHandler } from "./src/feedback.js";
import { createAskHandler } from "./src/handler.js";
import { createQuota } from "./src/quota.js";
import { createCallerVerifier } from "./src/verifyCaller.js";

// "Calendario AI": Ask through Gemini on Calendario's own key, for people who
// haven't added one. See ../README.md for setup and deploying.

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const GEMINI_MODEL = defineString("GEMINI_MODEL", { default: "gemini-3.8-flash" });
// Keep in step with CALENDARIO_AI_DAILY_LIMIT in the extension
// (src/store/services/ai/providers/calendario.js), which says it in Settings.
const DAILY_LIMIT = defineInt("DAILY_LIMIT", { default: 50 });
const GLOBAL_DAILY_LIMIT = defineInt("GLOBAL_DAILY_LIMIT", { default: 3000 });
// The extension's OAuth clients (manifest.json `oauth2`, `google_web`, `outlook`).
const GOOGLE_CLIENT_IDS = defineString("GOOGLE_CLIENT_IDS", {
  default:
    "221343553901-ikngm553va1cfbb1bv4abls5asrv7637.apps.googleusercontent.com,221343553901-dpvf2apql9fcofjrt2d2runfhtg2369t.apps.googleusercontent.com",
});
const OUTLOOK_CLIENT_ID = defineString("OUTLOOK_CLIENT_ID", { default: "f86c1b60-3040-4d58-91c9-0a291d14147f" });

initializeApp();

let handler = null;
// Built on the first request: params and secrets can only be read at runtime.
const getHandler = () => {
  if (handler) return handler;
  handler = createAskHandler({
    verifyCaller: createCallerVerifier({
      googleClientIds: GOOGLE_CLIENT_IDS.value()
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
      outlookClientId: OUTLOOK_CLIENT_ID.value(),
    }),
    quota: createQuota({
      db: getFirestore(),
      FieldValue,
      dailyLimit: DAILY_LIMIT.value(),
      globalDailyLimit: GLOBAL_DAILY_LIMIT.value(),
    }),
    generate: createGemini({ apiKey: () => GEMINI_API_KEY.value(), model: GEMINI_MODEL.value() }),
  });
  return handler;
};

export const ask = onRequest(
  {
    region: "us-central1",
    // Anyone may reach it; the handler checks each caller's sign-in.
    invoker: "public",
    secrets: [GEMINI_API_KEY],
    memory: "256MiB",
    timeoutSeconds: 60,
    maxInstances: 10,
    concurrency: 40,
  },
  (req, res) => getHandler()(req, res),
);

// The uninstall page's "why did you leave?" answers, saved to Firestore
// (collection `uninstallFeedback`). See src/feedback.js.
let feedbackHandler = null;
export const feedback = onRequest(
  { region: "us-central1", invoker: "public", memory: "256MiB", timeoutSeconds: 20, maxInstances: 3 },
  (req, res) => {
    feedbackHandler ||= createFeedbackHandler({ db: getFirestore(), FieldValue });
    return feedbackHandler(req, res);
  },
);
