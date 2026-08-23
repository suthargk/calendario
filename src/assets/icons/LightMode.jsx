import LightModeBackdrop from "./lightMode/LightModeBackdrop";
import LightModeContent from "./lightMode/LightModeContent";

const LightMode = () => {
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
        <LightModeBackdrop />
        <LightModeContent />
      </g>
    </svg>
  );
};

export default LightMode;
