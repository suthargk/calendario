import {
  DESCRIPTION_FILTER_OPTIONS,
  EVENT_STATUS_FILTER_OPTIONS,
  EVENT_TYPE_FILTER_OPTIONS,
  FILETYPE_FILTER_OPTIONS,
  LOCATION_FILTER_OPTIONS,
  RECURRING_FILTER_OPTIONS,
  VIDEO_PLATFORM_FILTER_OPTIONS,
} from "../searchUtils";
import { PillRow, SheetSection } from "./sheetParts";

// What kind of event: where it happens, what it has, and its status.
const TypeTab = ({
  platformChip,
  applyPlatform,
  locationChip,
  applyLocation,
  hasChip,
  applyEventType,
  recurringChip,
  applyRecurring,
  statusChip,
  applyEventStatus,
  descriptionChip,
  applyDescription,
  filetypeChip,
  applyFiletype,
  focusRingClass,
  t,
}) => {
  const rowProps = { focusRingClass, t };
  return (
    <div className="space-y-5">
      <SheetSection title={t("platformLabel")} hint={t("pickOne")}>
        <PillRow options={VIDEO_PLATFORM_FILTER_OPTIONS} chip={platformChip} onPick={applyPlatform} {...rowProps} />
      </SheetSection>
      <SheetSection title={t("locationLabel")} hint={t("pickOne")}>
        <PillRow options={LOCATION_FILTER_OPTIONS} chip={locationChip} onPick={applyLocation} {...rowProps} />
      </SheetSection>
      <SheetSection title={t("meetingCharacteristics")}>
        <div className="flex flex-wrap gap-1.5">
          <PillRow options={EVENT_TYPE_FILTER_OPTIONS} chip={hasChip} onPick={applyEventType} {...rowProps} />
          <PillRow options={RECURRING_FILTER_OPTIONS} chip={recurringChip} onPick={applyRecurring} {...rowProps} />
        </div>
      </SheetSection>
      <SheetSection title={t("eventStatusLabel")} hint={t("pickOne")}>
        <PillRow options={EVENT_STATUS_FILTER_OPTIONS} chip={statusChip} onPick={applyEventStatus} {...rowProps} />
      </SheetSection>
      <SheetSection title={t("descriptionLabel")} hint={t("pickOne")}>
        <PillRow options={DESCRIPTION_FILTER_OPTIONS} chip={descriptionChip} onPick={applyDescription} {...rowProps} />
      </SheetSection>
      <SheetSection title={t("attachmentTypeLabel")} hint={t("pickOne")}>
        <PillRow options={FILETYPE_FILTER_OPTIONS} chip={filetypeChip} onPick={applyFiletype} {...rowProps} />
      </SheetSection>
    </div>
  );
};

export default TypeTab;
