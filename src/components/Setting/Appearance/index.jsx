import React from "react";

import { motion } from "framer-motion";

import BellIcon from "../../../assets/icons/BellIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import GlobeOutlineIcon from "../../../assets/icons/GlobeOutlineIcon";
import MonitorIcon from "../../../assets/icons/MonitorIcon";
import PaletteIcon from "../../../assets/icons/PaletteIcon";
import { useTranslation } from "../../../i18n";
import AccentColor from "./AccentColor";
import ExpandMultipleEvents from "./ExpandMultipleEvents";
import Languages from "./Languages";
import OpenMode from "./OpenMode";
import OpenModePreview from "./OpenModePreview";
import PageLauncher from "./PageLauncher";
import RateCalendario from "./RateCalendario";
import ReminderNotifications from "./ReminderNotifications";
import ScrollWithTime from "./ScrollWithTime";
import SettingsSection from "./SettingsSection";
import ShowCurrentTime from "./ShowCurrentTime";
import Themes from "./Themes";
import TimelineOptions from "./TimelineOptions";
import TimelineView from "./TimelineView";

const Appearance = ({ tabActive }) => {
  const { t } = useTranslation();

  // Both settings under "Extension behavior" only exist on Chrome 114+ (the
  // side panel API — see OpenMode.jsx / PageLauncher.jsx), so the whole card
  // is dropped where they'd render empty (including the localhost dev stub).
  const hasExtensionBehavior =
    typeof chrome !== "undefined" && !!chrome.sidePanel;

  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="py-2 pt-4 space-y-3"
    >
      <SettingsSection
        icon={PaletteIcon}
        title={t("appearance")}
        description={t("appearanceDescription")}
        defaultOpen
      >
        <Themes />
        <AccentColor />
        {/* <Animation /> */}
      </SettingsSection>

      <SettingsSection
        icon={CalendarIcon}
        title={t("calendarDisplay")}
        description={t("calendarDisplayDescription")}
      >
        <TimelineView />
        <ScrollWithTime />
        <ShowCurrentTime />
        <TimelineOptions />
        <ExpandMultipleEvents />
      </SettingsSection>

      {hasExtensionBehavior && (
        <SettingsSection
          icon={MonitorIcon}
          title={t("extensionBehavior")}
          description={t("extensionBehaviorDescription")}
        >
          <OpenMode />
          <PageLauncher />
          <OpenModePreview />
        </SettingsSection>
      )}

      <SettingsSection
        icon={BellIcon}
        title={t("notifications")}
        description={t("notificationsDescription")}
      >
        <ReminderNotifications />
      </SettingsSection>

      <SettingsSection
        icon={GlobeOutlineIcon}
        title={t("languageRegion")}
        description={t("languageRegionDescription")}
      >
        <Languages />
      </SettingsSection>

      <RateCalendario />
    </motion.div>
  );
};

export default Appearance;
