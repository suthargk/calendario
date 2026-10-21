import { useEffect, useRef, useState } from "react";

import {
  getReviewPromptState,
  setReviewPromptState,
  setReviewPromptStatus,
} from "../store/services/reviewPromptStorage";
import { markShown, recordOpen, shouldShowReviewPrompt } from "../utils/reviewPrompt";

// Counts this open and decides, once per popup session, whether the review
// card shows. Waits for `ready` (events loaded) so the card never lands on
// top of a loader or an error. Once decided, the card stays until answered
// here, whatever storage says meanwhile.
const useReviewPrompt = (ready) => {
  const [visible, setVisible] = useState(false);
  const decidedRef = useRef(false);

  useEffect(() => {
    if (!ready || decidedRef.current) return;
    decidedRef.current = true;

    (async () => {
      const now = Date.now();
      const state = recordOpen(await getReviewPromptState(), now);
      const show = shouldShowReviewPrompt(state, now);
      await setReviewPromptState(show ? markShown(state, now) : state);
      if (show) setVisible(true);
    })();
  }, [ready]);

  return {
    visible,
    rate: () => {
      setVisible(false);
      setReviewPromptStatus("rated");
    },
    // Already counted as shown, so the snooze is in place; just hide.
    later: () => setVisible(false),
    never: () => {
      setVisible(false);
      setReviewPromptStatus("declined");
    },
  };
};

export default useReviewPrompt;
