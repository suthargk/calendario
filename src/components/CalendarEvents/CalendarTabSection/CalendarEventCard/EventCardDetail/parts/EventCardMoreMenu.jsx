import { createPortal } from "react-dom";

import { AnimatePresence, motion } from "framer-motion";

import MoreIcon from "../../../../../../assets/icons/MoreIcon";
import { useTranslation } from "../../../../../../i18n";

// The trigger button, its portal-rendered dropdown (positioned by
// useMoreOptionMenu against `.app`'s bounds rather than the card itself, so
// it doesn't get clipped by the card list's own scroll area), and the
// full-screen backdrop that closes it on an outside click.
const EventCardMoreMenu = ({
  isMoreOptionOpen,
  setIsMoreOptionOpen,
  moreOptionMenuPosition,
  moreOptionButtonRef,
  moreOptionMenuRef,
  onShowDetail,
  onRequestEdit,
  onRequestDelete,
}) => {
  const { t } = useTranslation();

  return (
    <>
      <button
        ref={moreOptionButtonRef}
        onClick={(e) => {
          e.stopPropagation();
          setIsMoreOptionOpen(!isMoreOptionOpen);
        }}
        className={`absolute text-gray-600 right-2.5 top-2.5 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-slate-600 dark:text-slate-400 dark:hover:text-slate-200 ${
          isMoreOptionOpen ? "bg-gray-100 dark:bg-slate-800" : ""
        }`}
      >
        <MoreIcon width={18} height={18} />
      </button>

      {createPortal(
        <AnimatePresence>
          {isMoreOptionOpen && (
            <motion.div
              ref={moreOptionMenuRef}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              style={{
                position: "fixed",
                top: moreOptionMenuPosition
                  ? moreOptionMenuPosition.top
                  : -9999,
                left: moreOptionMenuPosition
                  ? moreOptionMenuPosition.left
                  : -9999,
                transformOrigin: moreOptionMenuPosition?.openUpward
                  ? "right bottom"
                  : "right top",
              }}
              className="overflow-hidden flex flex-col divide-y dark:divide-slate-600 bg-white z-50 shadow-xl text-sm py-0.5 border border-gray-200 rounded-lg dark:bg-slate-800 dark:border-slate-600"
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onShowDetail();
                  setIsMoreOptionOpen(false);
                }}
                className="px-3 py-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {t("showEventDetail")}
              </button>
              {onRequestEdit && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestEdit();
                    setIsMoreOptionOpen(false);
                  }}
                  className="px-3 py-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {t("editEvent")}
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestDelete();
                  setIsMoreOptionOpen(false);
                }}
                className="px-3 py-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {t("deleteEvent")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.querySelector(".app"),
      )}

      {isMoreOptionOpen &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              setIsMoreOptionOpen(false);
            }}
            className="absolute top-0 left-0 right-0 bottom-0"
          ></div>,
          document.querySelector(".app"),
        )}
    </>
  );
};

export default EventCardMoreMenu;
