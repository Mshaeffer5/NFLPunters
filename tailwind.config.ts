import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Archivo Variable", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      colors: {
        page: "#F5F6F3",
        surface: "#FFFFFF",
        ink: { DEFAULT: "#191919", 2: "#5B625E", 3: "#6B716D" },
        rule: "#E1E4E0",
        turf: { DEFAULT: "#2D6A4D", dark: "#1E4B36", light: "#E7F0EA" },
        pylon: { DEFAULT: "#F47230", ink: "#B3470F", wash: "#FDEBDF" },
        good: { DEFAULT: "#257DE0", wash: "#E3EEFB" },
        bad: { DEFAULT: "#EC4647", wash: "#FCE5E5", ink: "#B3261E" },
      },
      maxWidth: { page: "1200px" },
    },
  },
  plugins: [],
} satisfies Config;
