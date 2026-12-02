import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        milk: "#FFF8FA", petal: "#FFE3EC", rose: "#F7A8C4", berry: "#C2527F",
        plum: "#5A3050", lilac: "#D9CCF5", mint: "#CDEFE3", honey: "#FFE9A8",
      },
      fontFamily: { body: ["var(--font-body)", "sans-serif"], pixel: ["var(--font-pixel)", "monospace"] },
    },
  },
} satisfies Config;
