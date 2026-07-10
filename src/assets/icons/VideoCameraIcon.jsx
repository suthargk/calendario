import React from "react";

const VideoCameraIcon = ({ ...rest }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...rest}
    >
      <rect x="2" y="6" width="14" height="12" rx="3" />
      <path d="M17 9.3v5.4l4.32 2.72A1 1 0 0 0 22.75 16.6V7.4a1 1 0 0 0-1.43-.9L17 9.3z" />
    </svg>
  );
};

export default VideoCameraIcon;
