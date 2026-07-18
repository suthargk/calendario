import React from "react";

const SparkleIcon = ({ ...rest }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...rest}
    >
      <path d="M11 2.5a1 1 0 0 1 1.94 0l1.2 4.66a4.5 4.5 0 0 0 3.2 3.2l4.66 1.2a1 1 0 0 1 0 1.94l-4.66 1.2a4.5 4.5 0 0 0-3.2 3.2l-1.2 4.66a1 1 0 0 1-1.94 0l-1.2-4.66a4.5 4.5 0 0 0-3.2-3.2L2 13.5a1 1 0 0 1 0-1.94l4.66-1.2a4.5 4.5 0 0 0 3.2-3.2z" />
    </svg>
  );
};

export default SparkleIcon;
