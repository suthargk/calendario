import React from "react";

const FilterIcon = ({ ...rest }) => {
  return (
    <svg
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...rest}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 6h16M8 12h8M11 18h2"
      />
    </svg>
  );
};

export default FilterIcon;
