import { useEffect, useRef, useState } from "react";

// A proper LIFO undo history for query *removals* — every explicit
// removal (a single chip's ×, Backspace-removes-last-chip, Escape's
// clear-to-browse-page shortcut, the × clear button) pushes the query as
// it was right before that removal via pushUndoSnapshot (called at each
// of those call sites, not inferred here). One Undo/Ctrl+Z pops exactly
// one step — remove duration:under-30 then time:morning then when:today
// one at a time, and three undos in a row bring each one back in reverse
// order, the same way a text editor's undo stack would. A single-slot
// "last removed" tracker can't do this: it would only ever be able to
// restore whichever chip happened to be removed *last*.
//
// New content — typed fresh, an autocomplete pick, a quick filter/recent
// search, a FilterPanel selection — invalidates the whole pending undo
// history instead of just leaving it stale: handleUndoClear replaces the
// *entire* query with a popped snapshot, so leaving stale entries around
// would risk silently discarding content the user added after the
// removal they're not even trying to undo. A removal never grows the
// query, so comparing trimmed lengths is enough to tell "content was
// added" apart from "content was removed" without needing to know which
// specific call site was responsible — except undo's own restore, which
// also grows the query and has to explicitly opt out via isRestoringUndoRef
// (exposed here so useNaturalLanguageConvert's automatic rewrite, which
// also grows the query, can exempt itself the same way).
export default function useUndoHistory(query, setQuery, inputRef) {
  const [undoStack, setUndoStack] = useState([]);
  // Which of the two things that push onto undoStack most recently did so —
  // a plain removal (chip ×, Backspace, Escape/Back's clear-to-browse-page,
  // the × clear button) or an automatic natural-language conversion — so the
  // toast that follows can show the right icon/copy for whichever one it
  // actually was, while both still share the exact same stack/Undo
  // button/6s dismiss.
  const [lastUndoReason, setLastUndoReason] = useState("removal");
  const isRestoringUndoRef = useRef(false);
  const previousQueryForUndoRef = useRef(query);
  const undoDismissTimerRef = useRef(null);

  const pushUndoSnapshot = (previousQuery, reason = "removal") => {
    if (!previousQuery.trim()) return;
    // Capped rather than unbounded — nothing past a handful of steps back
    // is a snapshot anyone's realistically trying to reach via undo, and an
    // unbounded array here would just be a slow memory leak for a session
    // with a lot of searching.
    setUndoStack((stack) => [...stack, previousQuery].slice(-10));
    setLastUndoReason(reason);
    clearTimeout(undoDismissTimerRef.current);
    // Auto-dismiss the whole history rather than letting it linger forever
    // — long enough to register and act on, short enough that it doesn't
    // become a stale offer to restore a removal from way earlier in the
    // session. Every new removal within the window pushes this back out.
    undoDismissTimerRef.current = setTimeout(() => setUndoStack([]), 6000);
  };

  useEffect(() => {
    const previous = previousQueryForUndoRef.current;
    previousQueryForUndoRef.current = query;

    if (isRestoringUndoRef.current) {
      isRestoringUndoRef.current = false;
      return;
    }

    if (query.trim().length > previous.trim().length) {
      setUndoStack([]);
      clearTimeout(undoDismissTimerRef.current);
    }
  }, [query]);

  useEffect(() => () => clearTimeout(undoDismissTimerRef.current), []);

  const handleUndoClear = () => {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    isRestoringUndoRef.current = true;
    setUndoStack((stack) => stack.slice(0, -1));
    setQuery(previous);
    inputRef.current?.focus();
  };

  // Cmd/Ctrl+Z is the standard keyboard undo gesture — window-level (like
  // the Escape handler in useKeyboardNav) so it fires regardless of which
  // element on the page currently has focus, matching how a browser's own
  // native undo wouldn't be scoped to one field either. Only intercepted
  // while there's actually something to restore, so it doesn't swallow e.g.
  // an in-progress native text-edit undo inside some other focused field on
  // the page.
  useEffect(() => {
    if (!undoStack.length) return;

    const onKeyDown = (e) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        handleUndoClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoStack]);

  return {
    undoStack,
    lastUndoReason,
    pushUndoSnapshot,
    handleUndoClear,
    isRestoringUndoRef,
  };
}
