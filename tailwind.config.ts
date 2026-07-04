import type { Config } from "tailwindcss";

// Vlastná "domácka" paleta – teplé krémové tóny, terakota a šalviová zelená.
// Zámerne žiadne default modro-fialové gradienty.
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#fdfaf5",
          100: "#faf3e8",
          200: "#f3e6d0",
          300: "#ead3b0",
        },
        terra: {
          50: "#fdf3ef",
          100: "#fbe3da",
          200: "#f6c3b1",
          300: "#ef9d81",
          400: "#e67552",
          500: "#d95a35",
          600: "#c34627",
          700: "#a23821",
          800: "#823020",
          900: "#6a2a1e",
        },
        sage: {
          50: "#f4f7f2",
          100: "#e5ece0",
          200: "#cbd9c2",
          300: "#a8bf9b",
          400: "#84a273",
          500: "#668754",
          600: "#4f6b41",
          700: "#405536",
          800: "#35452e",
          900: "#2d3a27",
        },
        ink: {
          50: "#f6f5f3",
          100: "#e8e6e1",
          200: "#d1cdc4",
          300: "#b0aa9c",
          400: "#8a8375",
          500: "#6e675a",
          600: "#575147",
          700: "#46423a",
          800: "#3a3731",
          900: "#33302b",
          950: "#1c1a17",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "serif"],
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(60, 45, 30, 0.06), 0 4px 16px rgba(60, 45, 30, 0.08)",
        nav: "0 -2px 12px rgba(60, 45, 30, 0.10)",
      },
      keyframes: {
        "pop-in": {
          "0%": { transform: "scale(0.6)", opacity: "0" },
          "70%": { transform: "scale(1.08)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(12px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
      animation: {
        "pop-in": "pop-in 0.25s ease-out",
        "slide-up": "slide-up 0.3s ease-out",
        "fade-in": "fade-in 0.25s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
