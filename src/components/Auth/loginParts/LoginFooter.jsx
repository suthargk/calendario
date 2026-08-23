import LockIcon from "../../../assets/icons/LockIcon";

const TERMS_OF_SERVICE_URL = "https://www.gauravsuthar.com/calendario/terms";
const PRIVACY_POLICY_URL = "https://www.gauravsuthar.com/calendario/privacy";

const LoginFooter = ({ t }) => {
  return (
    <div className="text-[10px] mt-auto dark:mt-0 -mx-1 pt-4 pb-2 flex items-center justify-center gap-1.5 text-gray-500 dark:text-slate-400 text-center flex-wrap">
      <LockIcon width={11} height={11} className="shrink-0" />
      <span>{t("legalAgreementPrefix")}</span>
      <a
        href={TERMS_OF_SERVICE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 dark:text-blue-400 hover:underline"
      >
        {t("termsOfService")}
      </a>
      <span>{t("legalAgreementConjunction")}</span>
      <a
        href={PRIVACY_POLICY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 dark:text-blue-400 hover:underline"
      >
        {t("privacyPolicy")}
      </a>
    </div>
  );
};

export default LoginFooter;
