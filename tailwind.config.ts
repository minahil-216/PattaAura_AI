import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        urdu: [
          "var(--font-urdu)",
          "Noto Nastaliq Urdu",
          "Jameel Noori Nastaleeq",
          "Nafees Web Naskh",
          "Tahoma",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
