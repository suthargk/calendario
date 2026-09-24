import React from "react";

import useAccentClasses from "../../../common/useAccentClasses";

// A titled section of the Integrations tab: an accent-filled icon badge, a
// title and one-line description, then the section's rows underneath.
const IntegrationsCard = ({ icon: Icon, title, description, children }) => {
  const accent = useAccentClasses();

  return (
    <section className="rounded-xl border border-gray-200/60 py-2 px-3 dark:border-slate-700/40 dark:bg-slate-800/50">
      <div className="mb-3 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent.solid}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-gray-900 dark:text-slate-50">
            {title}
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
};

export default IntegrationsCard;
