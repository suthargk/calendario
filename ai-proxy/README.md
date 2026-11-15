# Calendario AI proxy

A Firebase Cloud Function that lets people use Ask without an API key.
Calendario pays for the Gemini requests, and the Gemini key stays on the server.

```
extension ──(user's Google/Outlook access token)──▶ ask function ──(Calendario's key)──▶ Gemini API
                                                        │
                                                        └─ Firestore: requests per person per day
```

## What the function checks

- **Who is calling.**
  - **Google:** the token is checked with Google's `tokeninfo` endpoint. It must have been issued to one of Calendario's OAuth clients (`GOOGLE_CLIENT_IDS`).
  - **Outlook:** the token must belong to Calendario's Entra app (`OUTLOOK_CLIENT_ID`). Microsoft Graph's `/me` must also accept it.
  - A token issued for any other app is refused. The function never stores tokens or email addresses.
- **What is sent.** Only Ask's own request shape is accepted: a system prompt plus a short chat, with size limits in `src/validate.js`. The model and the output cap are fixed on the server.
- **How much.**
  - Each person gets `DAILY_LIMIT` requests per UTC day (default 50).
  - All users together get `GLOBAL_DAILY_LIMIT` (default 3000), which caps the bill.
  - A request is given back if Gemini fails.
  - The counters live in `aiUsage/{day}_{hash}`. The hash is of the account id, not the id itself.
- **Where calls come from.** Only `chrome-extension://…` pages and `http://localhost` are allowed (CORS). The sign-in check is what actually keeps others out.

## One-time setup

1. **Install the Firebase CLI and log in.**
   ```sh
   npm install -g firebase-tools
   firebase login
   ```
2. **Create the Firebase project.**
   - At <https://console.firebase.google.com>, choose **Add project**.
   - Pick the existing Google Cloud project that holds Calendario's OAuth clients (project number `221343553901`), or create a new project.
   - Switch the project to the **Blaze** plan; Cloud Functions require it.
   - Set a budget alert under Google Cloud console › Billing › Budgets.
3. **Create the Firestore database.** In the Firebase console, open Firestore › Create database, choose Production mode, and pick a region close to `us-central1`.
4. **Point this folder at the project.** Edit `.firebaserc` and replace `YOUR_FIREBASE_PROJECT_ID` with the project ID (the ID, not the number).
5. **Create a Gemini API key and store it as a secret.**
   - In AI Studio (<https://aistudio.google.com/apikey>), create a key on a project with billing turned on. On the paid tier, Google doesn't use the prompts to improve its products.
   - Store the key:
     ```sh
     firebase functions:secrets:set GEMINI_API_KEY
     ```
6. **Optional: clear out old counters automatically.** In Google Cloud console › Firestore › Time-to-live, add a policy for collection group `aiUsage` on the `expireAt` field.

## Deploy

```sh
cd ai-proxy/functions && npm install && npm test
cd .. && firebase deploy --only functions,firestore:rules
```

The deploy prints the function's URL, for example `https://ask-abc123-uc.a.run.app`.

## Turn it on in the extension

1. In the extension's root folder, create `.env.local` (it isn't committed):
   ```
   VITE_CALENDARIO_AI_URL=https://ask-abc123-uc.a.run.app
   ```
2. Build:
   ```sh
   npm run build:extension
   ```

Without that variable, the build doesn't offer Calendario AI at all. With it:
- **Calendario AI** appears first in Settings › Integrations › AI assistant.
- It becomes the default for anyone who hasn't chosen an AI.

## Settings

These are optional. The deploy asks for them once and saves the answers in `functions/.env.<project id>`; edit that file and deploy again to change them.

| Name | Default | |
| --- | --- | --- |
| `DAILY_LIMIT` | `50` | Requests per person per UTC day. Also change `CALENDARIO_AI_DAILY_LIMIT` in `src/store/services/ai/providers/calendario.js` to match, since Settings displays that number. |
| `GLOBAL_DAILY_LIMIT` | `3000` | Requests per day for all users together. With prepaid Gemini billing, spending also stops when the credit runs out. |
| `GEMINI_MODEL` | `gemini-3.8-flash` | The Gemini model to use. |
| `GOOGLE_CLIENT_IDS` | the two IDs in `manifest.json` | Comma-separated. |
| `OUTLOOK_CLIENT_ID` | the ID in `manifest.json` | |

## Responses

| Status | `error` | The extension shows |
| --- | --- | --- |
| 200 | — | the answer (`{ text, remaining }`) |
| 401 | `auth` | "needs a connected Google or Outlook account" (after one token refresh) |
| 429 | `quota` | "You've used today's free Calendario AI requests…" |
| 429 / 503 | `busy` | the usual "Too many requests right now" |
| 413 | `too_long` | "Something went wrong" |
| 422 | `refusal` | "The AI couldn't help with that request" |

## Privacy

Only what someone types into Ask is sent, plus today's date and their time zone. Events, guests and notes stay in the extension. Update the store listing and the privacy policy to say that this text now goes through Calendario's server to Google Gemini.
