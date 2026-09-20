import FileIcon from "../../../assets/icons/FileIcon";
import { htmlToPlainText } from "../../../utils/sanitizeEventDescription";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import RichTextEditor from "../parts/RichTextEditor";

const DescriptionSection = ({ spacerRef }) => {
  const { form, setField, t } = useCreateEvent();

  return (
    <CollapsibleCard
      icon={<FileIcon width={20} height={20} />}
      title={t("addDescription")}
      subtitle={t("descriptionHint")}
      foldedSubtitle={htmlToPlainText(form.description) || t("descriptionHint")}
      spacerRef={spacerRef}
    >
      <RichTextEditor
        inline
        initialHtml={form.description}
        onChange={(description) => setField({ description })}
      />
    </CollapsibleCard>
  );
};

export default DescriptionSection;
