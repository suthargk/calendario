import React from "react";

const StarIcon = ({ ...rest }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...rest}
    >
      <path d="M11.1 2.9a1 1 0 0 1 1.8 0l2.4 4.86 5.36.78a1 1 0 0 1 .56 1.7l-3.88 3.79.92 5.34a1 1 0 0 1-1.45 1.05L12 17.9l-4.8 2.52a1 1 0 0 1-1.46-1.05l.92-5.34-3.88-3.79a1 1 0 0 1 .56-1.7l5.36-.78z" />
    </svg>
  );
};

export default StarIcon;
