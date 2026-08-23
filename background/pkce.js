// Authorization Code + PKCE helpers shared by the Outlook and Zoom OAuth
// flows (background/outlookAuthFlow.js, background/zoomAuth.js).
/* exported generateCodeVerifier, generateCodeChallenge */

const base64UrlEncode = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

const generateCodeVerifier = () =>
  base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)).buffer);

const generateCodeChallenge = async (codeVerifier) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  return base64UrlEncode(digest);
};
