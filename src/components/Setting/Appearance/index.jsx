import React from "react";

import { motion } from "framer-motion";

import AccentColor from "./AccentColor";
import ExpandMultipleEvents from "./ExpandMultipleEvents";
import Languages from "./Languages";
import OpenMode from "./OpenMode";
import PageLauncher from "./PageLauncher";
import ReminderNotifications from "./ReminderNotifications";
import ScrollWithTime from "./ScrollWithTime";
import ShowCurrentTime from "./ShowCurrentTime";
import Themes from "./Themes";

const Appearance = ({ tabActive }) => {
  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="p-2 pt-4 divide-y space-y-3 dark:divide-slate-700"
    >
      <Themes />
      <AccentColor />
      {/* <Animation /> */}
      <ScrollWithTime />
      <ShowCurrentTime />
      <ExpandMultipleEvents />
      <OpenMode />
      <PageLauncher />
      <ReminderNotifications />

      <Languages />
    </motion.div>
  );
};

export default Appearance;
