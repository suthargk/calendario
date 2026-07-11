import React from "react";
import FileIcon from "../../../assets/icons/FileIcon";
import { useTranslation } from "../../../i18n";

const EventDescription = ({ description }) => {
  const { t } = useTranslation();
  const htmlFormatDescription = { __html: description };

  return (
    <div className="">
      <h2 className="font-medium text-xs flex items-center gap-1.5">
        <FileIcon width={13} height={13} className="text-gray-500 dark:text-slate-400" />
        {t("description")}
      </h2>
      <div
        className={`mt-2 bg-gray-50 rounded-lg dark:bg-slate-700 dark:border dark:border-slate-600  ${
          description.length > 100 ? "overflow-auto max-h-[150px]" : ""
        }`}
      >
        <p
          className="text-xs text-gray-700 p-2 break-words dark:text-slate-300"
          dangerouslySetInnerHTML={htmlFormatDescription}
        />
      </div>
    </div>
  );
};

export default EventDescription;
