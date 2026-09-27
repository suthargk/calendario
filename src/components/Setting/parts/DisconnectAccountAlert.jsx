import DangerIcon from "../../../assets/icons/DangerIcon";
import { useTranslation } from "../../../i18n";
import AlertOverlay from "../../common/AlertOverlay";

// "Disconnect this account?" confirmation — disconnecting stops the
// account's events syncing straight away, so it's worth one extra tap.
// `title`/`description` override the single-account wording (used by
// "Disconnect all accounts").
const DisconnectAccountAlert = ({
  isOpen,
  setIsOpen,
  account,
  isDisconnecting,
  onConfirm,
  title,
  description,
}) => {
  const { t } = useTranslation();
  const who = account?.profile?.email || account?.profile?.name || "";

  return (
    <AlertOverlay
      isAlertOverlayOpen={isOpen}
      setIsAlertOverlayOpen={setIsOpen}
      icon={<DangerIcon width={20} height={20} className="text-red-500" />}
      title={title || t("disconnectAccountTitle")}
      description={description || t("disconnectAccountConfirm").replace("{account}", who)}
      footerAction={
        <div className="flex gap-2 p-3">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="w-full rounded-lg border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={isDisconnecting}
            onClick={onConfirm}
            className="w-full rounded-lg border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:bg-red-400 disabled:opacity-60 dark:border-red-600 dark:bg-red-600"
          >
            {isDisconnecting ? t("disconnecting") : t("disconnectProvider")}
          </button>
        </div>
      }
    />
  );
};

export default DisconnectAccountAlert;
