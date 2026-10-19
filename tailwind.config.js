/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      keyframes: {
        flash: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        // A highlight sweeping left to right across a loading placeholder.
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        // Drag-to-create: the press marker fading in, the released range
        // settling into place, and its label popping in.
        "press-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        settle: {
          "0%": { transform: "scaleY(0.98)", opacity: "0.85" },
          "100%": { transform: "scaleY(1)", opacity: "1" },
        },
        pop: {
          "0%": { transform: "scale(0.96)" },
          "100%": { transform: "scale(1)" },
        },
        // A changed value easing in rather than swapping.
        "tick-in": {
          "0%": { opacity: "0.35", transform: "translateY(2px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        flash: "flash 3s ease-in-out infinite",
        shimmer: "shimmer 1.4s ease-in-out infinite",
        // Delayed a beat so a plain click never flashes it.
        "press-in": "press-in 120ms ease-out 80ms both",
        settle: "settle 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        pop: "pop 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        "tick-in": "tick-in 160ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
      },
      transitionTimingFunction: {
        // Soft spring-like ease-out the selection settles onto the grid with.
        settle: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  darkMode: "class",
  plugins: [],
};
