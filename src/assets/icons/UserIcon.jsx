import React from "react";

const UserIcon = ({ ...rest }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...rest}
    >
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 20c0-3.87 3.58-6.5 8-6.5s8 2.63 8 6.5v.5H4V20z" />
    </svg>
  );
};

export default UserIcon;
