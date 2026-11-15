import { useState } from "react";

// Copies `text` to the clipboard; resolves false when the browser refuses.
export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

// The "Copied" state a copy button shows for a moment after a click.
const useCopyState = () => {
  const [state, setState] = useState("idle");
  const copy = async (text) => {
    const ok = await copyText(text);
    setState(ok ? "copied" : "failed");
    setTimeout(() => setState("idle"), 2000);
  };
  return [state, copy];
};

export default useCopyState;
