import React from "react";

import calendarioIconDev from "../../assets/extension_icons/calendario.png";

// `assets/extension_icons/calendario.png` is copied to dist with a stable,
// unhashed filename on every build (see scripts/build-extension.js) — the
// same file the manifest's own icons point at. Resolving it through
// chrome.runtime.getURL avoids Vite's content-hashed asset pipeline, where a
// cached bundle from a previous build can reference a hash that no longer
// exists in dist after a rebuild (the "works sometimes" broken-image bug).
// chrome.runtime.getURL only exists in a real installed-extension context,
// so plain `npm run dev` falls back to the normal Vite-bundled import.
const calendarioIcon =
  typeof chrome !== "undefined" && chrome.runtime?.id
    ? chrome.runtime.getURL("assets/extension_icons/calendario.png")
    : calendarioIconDev;

const AppLoader = ({ title, description }) => {
  return (
    <div className="flex flex-col items-center justify-center gap-6 h-full w-full text-center px-8">
      <div className="relative flex items-center justify-center w-16 h-16">
        {/* ambient breathing glow */}
        <div className="absolute inset-0 rounded-full bg-indigo-500/15 dark:bg-indigo-400/10 blur-xl animate-pulse" />

        {/* static track ring */}
        <div className="absolute w-16 h-16 rounded-full border-2 border-gray-100 dark:border-slate-700/50" />

        {/* spinning accent arc */}
        <div
          className="absolute w-16 h-16 rounded-full border-2 border-transparent border-t-indigo-500 dark:border-t-indigo-400 animate-spin"
          style={{ animationDuration: "0.9s" }}
        />

        {/* brand mark */}
        <img
          src={calendarioIcon}
          alt="Calendario"
          width={36}
          height={36}
          className="relative w-9 h-9 object-contain drop-shadow-sm"
        />
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <p className="text-sm font-semibold text-gray-800 dark:text-slate-50">
          {title}
        </p>
        {description && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-gray-400 dark:text-slate-500">
            {description}
            <span className="inline-flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1 h-1 rounded-full bg-current animate-[flash_1.2s_ease-in-out_infinite]"
                  style={{ animationDelay: `${i * 0.18}s` }}
                />
              ))}
            </span>
          </p>
        )}
      </div>
    </div>
  );
};

export default AppLoader;
