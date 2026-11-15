// What Ask may send. The proxy pays for every token, so a request is held to
// the shape Calendario's own Ask makes — a system prompt and a short chat —
// and to sizes a real one stays well inside.
export const LIMITS = {
  systemChars: 60000,
  messages: 24,
  messageChars: 8000,
  totalChars: 90000,
};

export class RequestError extends Error {
  constructor(status, code, message = code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// { system, messages: [{ role: "user" | "assistant", content }] }, checked
// and trimmed to just those fields.
export const validateAskBody = (body) => {
  if (!body || typeof body !== "object") throw new RequestError(400, "bad_request", "Expected a JSON body.");
  const { system, messages } = body;
  if (typeof system !== "string" || !system.trim()) throw new RequestError(400, "bad_request", "Missing system.");
  if (!Array.isArray(messages) || !messages.length) throw new RequestError(400, "bad_request", "Missing messages.");
  if (system.length > LIMITS.systemChars || messages.length > LIMITS.messages) {
    throw new RequestError(413, "too_long");
  }
  const clean = messages.map((message) => {
    if (!message || (message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string") {
      throw new RequestError(400, "bad_request", "Each message needs a role and text content.");
    }
    if (message.content.length > LIMITS.messageChars) throw new RequestError(413, "too_long");
    return { role: message.role, content: message.content };
  });
  const total = system.length + clean.reduce((sum, message) => sum + message.content.length, 0);
  if (total > LIMITS.totalChars) throw new RequestError(413, "too_long");
  return { system, messages: clean };
};
