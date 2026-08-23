import GoogleIcon from "../../assets/logo/GoogleIcon";
import LogoIcon from "../../assets/logo/LogoIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomOriginalIcon from "../../assets/icons/ZoomOriginalIcon";
import { useTranslation } from "../../i18n";
import { isSidePanelView } from "../Setting/Appearance/OpenMode";
import FeatureGrid from "./FeatureGrid";
import LanguageSwitcher from "./LanguageSwitcher";
import LoginFooter from "./loginParts/LoginFooter";
import LoginHero from "./loginParts/LoginHero";
import useLoginHandlers from "./loginParts/useLoginHandlers";
import ProviderCard from "./ProviderCard";

const Login = ({
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { t } = useTranslation();
  const isPanel = isSidePanelView();

  const {
    isLoading,
    isOutlookLoading,
    isZoomLoading,
    error,
    handleSignIn,
    handleOutlookSignIn,
    handleZoomSignIn,
  } = useLoginHandlers({
    dispatch,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  });

  const providers = [
    {
      id: "google",
      Icon: GoogleIcon,
      title: t("continueWithGoogle"),
      subtitle: t("continueWithGoogleSubtitle"),
      isLoading,
      onClick: handleSignIn,
    },
    {
      id: "outlook",
      Icon: OutlookIcon,
      title: t("continueWithOutlook"),
      subtitle: t("continueWithOutlookSubtitle"),
      isLoading: isOutlookLoading,
      onClick: handleOutlookSignIn,
    },
    {
      id: "zoom",
      Icon: ZoomOriginalIcon,
      title: t("continueWithZoom"),
      subtitle: t("continueWithZoomSubtitle"),
      isLoading: isZoomLoading,
      onClick: handleZoomSignIn,
    },
  ];

  const errorMessage = error && (
    <div className="text-sm text-red-600 dark:text-red-400 text-center px-4">
      {error}
    </div>
  );

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden px-1 flex flex-col">
      <div className="flex items-center justify-between py-1">
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-50">
          <LogoIcon className="-rotate-12" width={28} height={28} />
          <h1 className="text-base font-medium text-gray-700 dark:text-slate-50">
            Calendario
          </h1>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="flex flex-col dark:justify-center dark:h-full">
        <LoginHero />

        <h2 className="mt-2 text-lg font-bold text-center text-gray-900 dark:text-slate-50 leading-tight">
          {t("loginHeadlinePrimary")}
          <br />
          <span className="text-blue-600 dark:text-blue-400">
            {t("loginHeadlineAccent")}
          </span>
        </h2>
        <p className="font-light text-xs text-gray-600 text-center px-4 mt-1.5 dark:text-slate-300">
          {t("loginSubtext")}
        </p>

        {errorMessage && <div className="mt-3">{errorMessage}</div>}

        <div className="mt-4">
          <div className="flex flex-col gap-1.5 w-full items-center">
            {providers.map(
              ({
                id,
                Icon,
                title,
                subtitle,
                isLoading: providerLoading,
                onClick,
              }) => (
                <ProviderCard
                  key={id}
                  Icon={Icon}
                  title={title}
                  subtitle={subtitle}
                  loadingText={t("signingIn")}
                  isLoading={providerLoading}
                  onClick={onClick}
                  isPanel={isPanel}
                />
              ),
            )}
          </div>
        </div>

        {isPanel && (
          <>
            <div className="mt-6 pt-4 border-t border-gray-100 dark:border-slate-700">
              <FeatureGrid />
            </div>
          </>
        )}
      </div>
      <LoginFooter t={t} />
    </div>
  );
};

export default Login;
