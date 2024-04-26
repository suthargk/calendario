import React from "react";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";

const Loader = ({ className, ...rest }) => {
  return (
    <div
      className={`flex justify-center items-center h-full w-full ${className}`}
      {...rest}
    >
      <SpinnerIcon width={24} height={24} className="fill-gray-500" />
    </div>
  );
};

export default Loader;
