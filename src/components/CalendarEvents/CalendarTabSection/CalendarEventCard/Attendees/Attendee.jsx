import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import { attendeeBgColor, colors, textColor } from "../../../../../color";
import { generateUserProfile } from "../../../../../store/reducers/utils";
import { getAttendeeStatus } from "../../../../../utils";
import CheckedIcon from "../../../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../../../assets/icons/CopyIcon";

// Minimum gap (px) to keep the arrow away from the tooltip's rounded corners.
const ARROW_EDGE_PADDING = 8;

// Falls back to a fixed palette entry rather than trusting every caller to
// have a colored attendee on hand — an event merged into the store outside
// the normal load path (e.g. an UPDATE_EVENT for an event never fetched via
// the range query) can otherwise reach here with no `.color` at all, and
// attendeeBgColor[undefined] would throw on the next property access.
const resolveAttendeeColor = (color) =>
  color && attendeeBgColor[color] ? color : colors[0];

const Attendee = ({ user, AttendeeColor: rawAttendeeColor, status }) => {
  const AttendeeColor = resolveAttendeeColor(rawAttendeeColor);
  const attendName = user.displayName || user.email;
  const attendTagName = generateUserProfile(attendName);
  // Tracked separately because the tooltip is portaled out to .app (so it
  // can escape ancestor `overflow` clipping, e.g. the horizontally
  // scrollable attendee row in the event detail overlay) and is therefore
  // no longer a DOM descendant of the avatar — the avatar's onMouseLeave
  // fires as the pointer crosses into the (now detached) tooltip, so each
  // needs its own hover flag and the two are OR'd together.
  const [isAvatarHovered, setIsAvatarHovered] = useState(false);
  const [isTooltipHovered, setIsTooltipHovered] = useState(false);
  const isHovered = isAvatarHovered || isTooltipHovered;
  const [tooltipOffset, setTooltipOffset] = useState(null);
  const [isEmailCopied, setIsEmailCopied] = useState(false);
  const avatarRef = useRef(null);
  const tooltipRef = useRef(null);
  const copiedTimeoutRef = useRef(null);

  // Measured against the real avatar/tooltip DOM (not a static "is this the
  // first/last avatar" guess) so the tooltip actually fits the popup's
  // viewport and the arrow points at whichever avatar triggered it, no
  // matter where that avatar sits in the stack. Coordinates are viewport-
  // relative (not avatar-relative) because the tooltip is portaled out to
  // .app and positioned with `fixed` — see the render below for why.
  useLayoutEffect(() => {
    if (!isHovered || !user.email) {
      setTooltipOffset(null);
      return;
    }

    const avatarEl = avatarRef.current;
    const tooltipEl = tooltipRef.current;
    if (!avatarEl || !tooltipEl) return;

    const avatarRect = avatarEl.getBoundingClientRect();
    const tooltipWidth = tooltipEl.offsetWidth;
    const viewportWidth = window.innerWidth;

    const fitsRight = avatarRect.left + tooltipWidth <= viewportWidth;
    const fitsLeft = avatarRect.right - tooltipWidth >= 0;

    let boxLeft;
    if (fitsRight) {
      boxLeft = avatarRect.left;
    } else if (fitsLeft) {
      boxLeft = avatarRect.right - tooltipWidth;
    } else {
      // Neither side fully fits (very long email in a very narrow spot) —
      // clamp inside the viewport rather than letting either side run off.
      boxLeft = Math.min(
        Math.max(avatarRect.left, 0),
        Math.max(viewportWidth - tooltipWidth, 0),
      );
    }

    const avatarCenter = avatarRect.left + avatarRect.width / 2;
    const rawArrowLeft = avatarCenter - boxLeft;
    const arrowLeft = Math.min(
      Math.max(rawArrowLeft, ARROW_EDGE_PADDING),
      Math.max(tooltipWidth - ARROW_EDGE_PADDING, ARROW_EDGE_PADDING),
    );

    setTooltipOffset({ top: avatarRect.bottom, left: boxLeft, arrowLeft });
  }, [isHovered, user.email]);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  const handleCopyEmail = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(user.email);

    setIsEmailCopied(true);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setIsEmailCopied(false), 1500);
  };

  return (
    <div
      ref={avatarRef}
      style={{ fontSize: "11px", width: "26px", height: "26px" }}
      onMouseEnter={() => setIsAvatarHovered(true)}
      onMouseLeave={() => setIsAvatarHovered(false)}
      className={`relative flex justify-center items-center border-2 dark:border-slate-700 border-white -mr-2 rounded-full uppercase ${textColor[AttendeeColor].darkest} ${attendeeBgColor[AttendeeColor].light} ${attendeeBgColor[AttendeeColor].darkMode} ${textColor[AttendeeColor].darkMode.light}`}
    >
      <span>{attendTagName}</span>
      {status && (
        <span className="absolute bottom-0 right-[1px]">
          {getAttendeeStatus(status)}
        </span>
      )}
      {isHovered &&
        user.email &&
        createPortal(
          <div
            ref={tooltipRef}
            onMouseEnter={() => setIsTooltipHovered(true)}
            onMouseLeave={() => setIsTooltipHovered(false)}
            style={{
              top: tooltipOffset ? `${tooltipOffset.top}px` : 0,
              left: tooltipOffset ? `${tooltipOffset.left}px` : 0,
              visibility: tooltipOffset ? "visible" : "hidden",
            }}
            className="fixed z-50 shadow-2xl w-max"
          >
            <div className="relative">
              <div
                style={{
                  clipPath: "polygon(50% 40%, 0% 100%, 100% 100%)",
                  left: tooltipOffset ? `${tooltipOffset.arrowLeft}px` : "50%",
                  transform: "translateX(-50%)",
                }}
                className="absolute -top-2 h-2 w-2 bg-black"
              />
              <div
                style={{ fontSize: "10px" }}
                className="flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded font-light bg-black text-white normal-case"
              >
                <span>{user.email}</span>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className={`flex items-center justify-center shrink-0 rounded-full p-0.5 transition-colors duration-200 ${
                    isEmailCopied
                      ? "text-green-400"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isEmailCopied ? (
                      <motion.span
                        key="copied"
                        initial={{ scale: 0.4, opacity: 0, rotate: -45 }}
                        animate={{ scale: 1, opacity: 1, rotate: 0 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="flex"
                      >
                        <CheckedIcon height={10} width={10} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="flex"
                      >
                        <CopyIcon height={10} width={10} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </div>
          </div>,
          document.querySelector(".app"),
        )}
    </div>
  );
};

export default Attendee;
