import { useCreateEvent } from "../CreateEventContext";
import { SheetHeader } from "./ui";

// The header every pushed page shares. By default it's the sheet-style one
// (title left, × dismisses just this page); `centered` gives the
// back-button variant, which has no ×.
const SubHeader = ({ title, subtitle, centered = false }) => {
  const { back, t } = useCreateEvent();

  if (centered) {
    return (
      <SheetHeader
        title={title}
        subtitle={subtitle}
        onBack={() => back()}
      />
    );
  }

  return (
    <SheetHeader
      title={title}
      subtitle={subtitle}
      onClose={() => back()}
      closeLabel={t("close")}
    />
  );
};

export default SubHeader;
