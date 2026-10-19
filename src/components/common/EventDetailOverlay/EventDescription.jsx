import { useTranslation } from "../../../i18n";
import { CARD, DetailSection } from "./detailUi";

const EventDescription = ({ description }) => {
  const { t } = useTranslation();

  return (
    <DetailSection title={t("description")}>
      <div
        className={`${CARD} px-3 py-2.5 text-[13px] leading-relaxed text-gray-700 [overflow-wrap:anywhere] dark:text-slate-300 [&_a]:text-blue-600 [&_a]:underline [&_a]:underline-offset-2 dark:[&_a]:text-blue-400 [&_b]:font-semibold [&_b]:text-gray-900 dark:[&_b]:text-slate-50 [&_strong]:font-semibold [&_strong]:text-gray-900 dark:[&_strong]:text-slate-50 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5`}
        dangerouslySetInnerHTML={{ __html: description }}
      />
    </DetailSection>
  );
};

export default EventDescription;
