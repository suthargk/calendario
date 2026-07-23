import React from "react";

const ZoomIcon = ({ ...rest }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      id="Layer_1"
      version="1.1"
      viewBox="0 0 100 100"
      {...rest}
    >
      <defs>
        <linearGradient
          id="linear-gradient"
          x1="23.666"
          x2="76.334"
          y1="6.388"
          y2="97.612"
          gradientTransform="matrix(1 0 0 -1 0 102)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#0845bf"></stop>
          <stop offset="0.6" stopColor="#0b5cff"></stop>
          <stop offset="1" stopColor="#4f90ee"></stop>
        </linearGradient>
        <clipPath id="clippath">
          <path fill="none" d="M0 0h100v100H0z"></path>
        </clipPath>
      </defs>
      <g clipPath="url(#clippath)">
        <path
          fill="url(#linear-gradient)"
          d="M100 50c0 5.347-.43 10.59-1.25 15.702-2.72 16.923-16.125 30.33-33.048 33.047C60.589 99.57 55.347 100 50 100s-10.59-.43-15.702-1.25C17.375 96.03 3.97 82.624 1.251 65.701.43 60.59 0 55.347 0 50s.43-10.59 1.25-15.702C3.97 17.375 17.376 3.97 34.299 1.251 39.411.43 44.653 0 50 0s10.59.43 15.702 1.25C82.625 3.97 96.03 17.376 98.749 34.299A99 99 0 0 1 100 50"
        ></path>
        <path
          fill="#fff"
          d="M42.515 65.277H17.769a4.265 4.265 0 0 1-3.951-2.641 4.265 4.265 0 0 1 .927-4.662l17.14-17.14H19.6a6.11 6.11 0 0 1-6.11-6.11h22.82a4.26 4.26 0 0 1 3.952 2.64 4.265 4.265 0 0 1-.926 4.662l-17.14 17.14h14.208a6.11 6.11 0 0 1 6.111 6.11M86.511 46.18c0-6.57-5.345-11.916-11.916-11.916-3.514 0-6.677 1.53-8.86 3.959a11.89 11.89 0 0 0-8.86-3.959c-6.57 0-11.916 5.346-11.916 11.916v19.095a6.11 6.11 0 0 0 6.11-6.11V46.18c0-3.201 2.605-5.805 5.806-5.805s5.805 2.604 5.805 5.805v12.985a6.11 6.11 0 0 0 6.11 6.11V46.181c0-3.201 2.604-5.805 5.805-5.805S80.4 42.98 80.4 46.18v12.985a6.11 6.11 0 0 0 6.11 6.11z"
        ></path>
      </g>
    </svg>
  );
};

export default ZoomIcon;
