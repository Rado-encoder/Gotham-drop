import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111111",
        steel: "#46505A",
        mist: "#F4F5F7",
        signal: "#0B6E4F",
        accent: "#C2E812"
      }
    }
  },
  plugins: []
} satisfies Config;
