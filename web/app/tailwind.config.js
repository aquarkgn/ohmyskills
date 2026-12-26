/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./web/app/app.html",
    "./web/shared/analytics.js",
    "./web/shared/views/**/*.js",
    "./web/shared/editors.js",
    "./web/shared/bridge.js",
    "./web/shared/i18n.js",
    "./web/shared/release-fallback.js",
    "./web/shared/audit.js"
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
          800: "#065f46"
        },
        dark: {
          950: "#0A0D12",
          900: "#111622",
          850: "#161D2B",
          800: "#1C2638",
          700: "#27354D"
        }
      },
      fontFamily: {
        sans: ['"Inter"', "-apple-system", "BlinkMacSystemFont", '"Noto Sans SC"', '"Source Han Sans SC"', "sans-serif"],
        mono: ['"JetBrains Mono"', '"SF Mono"', '"Noto Sans SC"', '"Source Han Sans SC"', "monospace"]
      }
    }
  },
  plugins: []
};
