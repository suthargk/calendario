import React from "react";

import LightningIcon from "../../assets/icons/LightningIcon";
import RefreshIcon from "../../assets/icons/RefreshIcon";
import ShieldIcon from "../../assets/icons/ShieldIcon";
import { useTranslation } from "../../i18n";

const FeatureGrid = () => {
  const { t } = useTranslation();

  const features = [
    {
      id: "secure",
      Icon: ShieldIcon,
      iconClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30",
      title: t("featureSecureTitle"),
      description: t("featureSecureDescription"),
    },
    {
      id: "sync",
      Icon: RefreshIcon,
      iconClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30",
      title: t("featureSyncTitle"),
      description: t("featureSyncDescription"),
    },
    {
      id: "fast",
      Icon: LightningIcon,
      iconClass: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30",
      title: t("featureFastTitle"),
      description: t("featureFastDescription"),
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      {features.map(({ id, Icon, iconClass, title, description }) => (
        <div key={id} className="flex flex-col items-center gap-1.5">
          <span className={`w-9 h-9 rounded-full flex items-center justify-center ${iconClass}`}>
            <Icon width={16} height={16} />
          </span>
          <p className="text-[11px] font-semibold text-gray-800 dark:text-slate-50 leading-tight">
            {title}
          </p>
          <p className="text-[10px] text-gray-500 dark:text-slate-400 leading-tight">
            {description}
          </p>
        </div>
      ))}
    </div>
  );
};

export default FeatureGrid;
