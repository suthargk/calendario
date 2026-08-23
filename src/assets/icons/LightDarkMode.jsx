import DarkModePane from "./lightDarkMode/DarkModePane";
import LightModePane from "./lightDarkMode/LightModePane";

const LightDarkMode = () => {
  return (
    <svg
      fill="none"
      height="100%"
      viewBox="0 10 433 320"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <LightModePane />
      <DarkModePane />
    </svg>
  );
};

export default LightDarkMode;
