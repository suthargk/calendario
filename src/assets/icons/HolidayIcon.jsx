import { useId } from "react";

// A palm tree on an island: a day off. Drawn through a mask (white strokes
// show, the grey fills show half), filled with currentColor. Each copy gets
// its own mask id, since the icon appears several times on one page.
const HolidayIcon = ({ ...rest }) => {
  const maskId = `holiday-mask-${useId().replace(/:/g, "")}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      {...rest}
    >
      <defs>
        <mask id={maskId}>
          <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4">
            <path
              fill="#555"
              d="m11 14.999l-6 1c1.63-7.514 6.364-9.993 11-10c2.997-.005 5.952 1.026 8 2c2.048-.974 5-2 8-2c4.611 0 9.37 2.486 11 10l-6-1c.559 2.1 1.788 5.792 0 9c-2.98-2.673-9.87-6.709-13-9c-3.13 2.291-10.02 6.327-13 9c-1.788-3.207-.559-6.9 0-9"
            />
            <path d="M24 15c-.755 3.889-1.811 13.533 0 21" />
            <path fill="#555" d="M12 42h24c-4.787-4.585-7-5.995-12-6s-10.108 3.382-12 6" />
          </g>
        </mask>
      </defs>
      <path fill="currentColor" stroke="none" d="M0 0h48v48H0z" mask={`url(#${maskId})`} />
    </svg>
  );
};

export default HolidayIcon;
