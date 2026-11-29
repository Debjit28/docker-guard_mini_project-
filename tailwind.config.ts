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
          950: "#070b14",
          900: "#0b1120",
          850: "#0f172a",
          800: "#131c30",
          700: "#1c2942",
        },
        cyan: {
          400: "#22d3ee",
          500: "#06b6d4",
        },
      },
      boxShadow: {
        panel: "0 20px 45px -30px rgba(34, 211, 238, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
