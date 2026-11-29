import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0b0d10",
          900: "#101317",
          850: "#15191e",
          800: "#1d2229",
          700: "#2a3038",
        },
        accent: {
          DEFAULT: "#4f8ff7",
          hover: "#6ea5f7",
        },
      },
    },
  },
  plugins: [],
};

export default config;
