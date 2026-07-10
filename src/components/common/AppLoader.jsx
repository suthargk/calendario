import React from "react";

const DOT_COUNT = 8;
const RADIUS = 15;

const AppLoader = ({ title, description }) => {
  return (
    <div className="flex flex-col items-center justify-center gap-4 h-full w-full text-center px-8">
      <div className="relative w-9 h-9 animate-[spin_1.1s_linear_infinite]">
        {Array.from({ length: DOT_COUNT }).map((_, index) => {
          const angle = (360 / DOT_COUNT) * index;
          const fade = index / DOT_COUNT;
          const size = 8 - fade * 3.5;

          return (
            <span
              key={index}
              className="absolute top-1/2 left-1/2 rounded-full bg-blue-500 dark:bg-blue-400"
              style={{
                width: `${size}px`,
                height: `${size}px`,
                opacity: 1 - fade * 0.85,
                transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${RADIUS}px)`,
              }}
            />
          );
        })}
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-800 dark:text-slate-50">
          {title}
        </p>
        {description && (
          <p className="text-xs font-medium text-blue-500 dark:text-blue-400 mt-1">
            {description}
          </p>
        )}
      </div>
    </div>
  );
};

export default AppLoader;
