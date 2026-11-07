import React from "react";

import CalendarTabSectionTop from "./CalendarTabSectionTop";

const CalendarTabSection = ({ tabActive, handleTab, showTasks }) => {
  return (
    <div className="w-full">
      <CalendarTabSectionTop tabActive={tabActive} handleTab={handleTab} showTasks={showTasks} />
    </div>
  );
};

export default CalendarTabSection;
