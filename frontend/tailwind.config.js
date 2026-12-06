/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#090909",
        surface: "#111111",
        card: "#171717",
        elevated: "#202020",
        line: "#303030",
        accent: "#00E676",
        danger: "#FF3030",
        secondary: "#B3B3B3",
        muted: "#777777",
      },
    },
  },
  plugins: [],
};
