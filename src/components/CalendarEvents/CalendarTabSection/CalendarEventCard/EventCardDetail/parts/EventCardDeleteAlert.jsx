import SpinnerIcon from "../../../../../../assets/icons/SpinnerIcon";
import TrashIcon from "../../../../../../assets/icons/TrashIcon";
import { useTranslation } from "../../../../../../i18n";
import AlertOverlay from "../../../../../common/AlertOverlay";
import DeleteScopeAlertBody from "./DeleteScopeAlertBody";

const EventCardDeleteAlert = ({
  event,
  isRecurringEvent,
  isAlertOverlayOpen,
  setIsAlertOverlayOpen,
  isButtonLoading,
  radioButtonValue,
  handleChange,
  handleDeleteEvent,
  onCancel,
}) => {
  const { t } = useTranslation();

  return (
    <AlertOverlay
      setIsAlertOverlayOpen={setIsAlertOverlayOpen}
      isAlertOverlayOpen={isAlertOverlayOpen}
      title={isRecurringEvent ? t("deleteRecurringEvent") : t("deleteEvent")}
      description={
        isRecurringEvent
          ? t("deleteRecurringEventDescription")
          : t("deleteEventDescription")
      }
      body={
        isRecurringEvent ? (
          <DeleteScopeAlertBody
            handleChange={handleChange}
            radioButtonValue={radioButtonValue}
            provider={event.provider}
          />
        ) : null
      }
      icon={<TrashIcon width={20} height={20} className="text-red-500" />}
      footerAction={
        <div className="flex gap-2 p-3">
          <button
            onClick={onCancel}
            className="w-full rounded-xl border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
          >
            {t("cancel")}
          </button>
          <button
            onClick={() => handleDeleteEvent(event)}
            className="relative flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:border-red-400 hover:bg-red-400 dark:border-red-600 dark:bg-red-600 dark:hover:border-red-500 dark:hover:bg-red-500"
          >
            {isButtonLoading ? (
              <SpinnerIcon width={14} height={14} className="text-white" />
            ) : (
              <TrashIcon width={14} height={14} />
            )}
            <span>{t("deleteEvent")}</span>
          </button>
        </div>
      }
    />
  );
};

export default EventCardDeleteAlert;
