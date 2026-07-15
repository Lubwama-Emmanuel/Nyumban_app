/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        league_bold: "league_bold",
        league_medium: "league_medium",
        league_regular: "league_regular",
        league_semi_bold: "league_semi_bold",
        league_light: "league_light",
      },
    },
  },
  plugins: [],
};
