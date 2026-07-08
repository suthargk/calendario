import React from "react";
import { useTranslation } from "../../../i18n";

const Location = ({ location }) => {
  const { t } = useTranslation();

  return (
    <div>
      <h2 className="font-medium text-xs">{t("location")}</h2>
      <p className="text-gray-600 text-sm dark:text-slate-400">{location}</p>
    </div>
  );
};

export default Location;
