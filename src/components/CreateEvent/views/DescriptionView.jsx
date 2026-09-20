import { useCreateEvent } from "../CreateEventContext";
import RichTextEditor from "../parts/RichTextEditor";
import SubHeader from "../parts/SubHeader";
import { PrimaryButton, SheetFooter } from "../parts/ui";

const DescriptionView = () => {
  const { form, setField, back, t } = useCreateEvent();

  return (
    <>
      <SubHeader title={t("description")} />
      <div className="flex min-h-0 flex-1 flex-col px-3.5 pb-3 pt-1">
        <RichTextEditor
          initialHtml={form.description}
          onChange={(description) => setField({ description })}
        />
      </div>
      <SheetFooter>
        <PrimaryButton onClick={back}>{t("done")}</PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default DescriptionView;
