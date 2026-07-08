import React from "react";
import { useTranslation } from "../../../i18n";

const JoinByPhone = ({ joinByPhone }) => {
  const { t } = useTranslation();

  return (
    <div>
      <h2 className="font-medium text-xs text-purple-600 dark:text-slate-50">
        {t("joinByPhone")}
      </h2>
      <p className="text-sm text-gray-700 dark:text-slate-400">
        {joinByPhone?.label} PIN: {joinByPhone.pin}
      </p>
    </div>
  );
};

export default JoinByPhone;
