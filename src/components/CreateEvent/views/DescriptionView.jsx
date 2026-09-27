import { useCreateEvent } from "../CreateEventContext";
import RichTextEditor from "../parts/RichTextEditor";
import SubHeader from "../parts/SubHeader";
import { PrimaryButton } from "../parts/ui";

// The description on a sheet of its own, for writing more than the card's
// editor comfortably shows: the same editor, filling the sheet. Edits go
// straight to the form, so closing it any way (Done, ×, a swipe down) keeps
// them; the card's editor picks them up when it's back in view.
const DescriptionView = () => {
  const { form, setField, back, t } = useCreateEvent();

  return (
    <>
      <SubHeader title={t("description")} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3.5 pb-3.5 pt-1">
        <RichTextEditor
          initialHtml={form.description}
          onChange={(description) => setField({ description })}
        />
        <div className="flex">
          <PrimaryButton onClick={() => back()}>{t("done")}</PrimaryButton>
        </div>
      </div>
    </>
  );
};

export default DescriptionView;
