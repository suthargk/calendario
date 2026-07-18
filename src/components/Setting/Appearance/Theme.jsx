import React from "react";

const Theme = ({ id, value, children, onChange, className }) => {
  return (
    <label htmlFor={id} className={className}>
      {/* sr-only (not hidden/display:none) keeps this reachable via Tab —
          a display:none input can never receive focus, which was silently
          dropping this control from the keyboard nav order entirely. peer
          lets the caller's own visual box (with its own border-radius) pick
          up a focus-visible ring — see Themes.jsx/AccentColor.jsx. */}
      <input
        id={id}
        type="radio"
        className="peer sr-only"
        checked={value}
        onChange={onChange}
        name={id}
      />
      {children}
    </label>
  );
};

export default Theme;
