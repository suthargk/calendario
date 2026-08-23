import DarkModeBackdrop from "./darkMode/DarkModeBackdrop";
import DarkModeContent from "./darkMode/DarkModeContent";

const DarkMode = () => {
  return (
    <svg
      fill="none"
      height="100%"
      viewBox="0 10 430 320"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g clipPath="url(#a)">
        <DarkModeBackdrop />
        <DarkModeContent />
      </g>
    </svg>
  );
};

export default DarkMode;
