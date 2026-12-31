/** @type {import('tailwindcss').Config} */
module.exports = {
  prefix: "tw-",
  theme: {
    extend: {
      colors: {
        admin: {
          primary: "var(--color-admin-primary)",
          "primary-hover": "var(--color-admin-primary-hover)",
          text: "var(--admin-text)",
          muted: "var(--admin-muted)",
          border: "var(--admin-border)",
          surface: "var(--admin-surface)",
          actionbar: "color-mix(in srgb, var(--color-backdrop) 94%, transparent)",
        },
      },
      fontFamily: {
        admin: ["var(--font-family-admin)"],
      },
    },
  },
  corePlugins: {
    preflight: false,
  },
  purge: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  content: [],
};
