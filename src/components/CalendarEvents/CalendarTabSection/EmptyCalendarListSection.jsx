import React from "react";
import EmptyCalendarIcon from "../../../assets/icons/EmptyCalendarIcon";
import { useTranslation } from "../../../i18n";

const EmptyCalendarListSection = () => {
  const { t } = useTranslation();

  return (
    <div
      style={{ borderWidth: 1, height: "20.03rem" }}
      className="rounded-xl border-gray-200 dark:border-slate-700 flex justify-center items-center flex-col space-y-4 py-4 h-80"
    >
      <EmptyCalendarIcon width={50} height={50} />
      <div className="space-y-1 text-center">
        <h2 className="text-lg font-medium">{t("noMeetings")}</h2>
        <p className="text-gray-600 font-light">{t("noMeetingsDescription")}</p>
      </div>
    </div>
  );
};

export default EmptyCalendarListSection;
