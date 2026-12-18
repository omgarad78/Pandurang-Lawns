/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#F3EEE4",
        cream: "#F8F4EC",
        sand: "#E4D8C4",
        gold: "#A68456",
        maroon: "#6B2433",
        "maroon-deep": "#43151F",
        forest: "#1E3A32",
        ink: "#2A231C",
        muted: "#6E645B",
      },
      fontFamily: {
        serif: ["Cormorant Garamond", "Georgia", "serif"],
        sans: ["Outfit", "Segoe UI", "sans-serif"],
      },
      maxWidth: {
        page: "1120px",
      },
    },
  },
  plugins: [],
};
