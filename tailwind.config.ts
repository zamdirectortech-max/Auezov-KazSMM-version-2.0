import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#282335",
        cloud: "#f7f6fa",
        line: "#e0dbe9",
        brand: "#514181",
        lime: "#c7b9de",
        cobalt: "#675596",
      },
      boxShadow: {
        soft: "0 18px 60px rgba(11, 31, 51, 0.09)",
      },
    },
  },
  plugins: [],
};

export default config;
