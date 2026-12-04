import type { Config } from "tailwindcss";

/**
 * Tailwind memetakan token Rana (CSS variables di globals.css).
 * Skala spacing bawaan Tailwind (1 = 4px, 0.5 = 2px, 1.5 = 6px, …) sama dengan skala space-* Rana.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        sunken: "var(--surface-sunken)",
        line: { DEFAULT: "var(--border)", strong: "var(--border-strong)" },
        ink: { DEFAULT: "var(--ink)", muted: "var(--ink-muted)", subtle: "var(--ink-subtle)" },
        accent: { DEFAULT: "var(--accent)", hover: "var(--accent-hover)", soft: "var(--accent-soft)", on: "var(--on-accent)" },
        focus: "var(--focus-ring)",
        neutral: { fg: "var(--neutral-fg)", bg: "var(--neutral-bg)" },
        success: { fg: "var(--success-fg)", bg: "var(--success-bg)" },
        warning: { fg: "var(--warning-fg)", bg: "var(--warning-bg)" },
        danger: { fg: "var(--danger-fg)", bg: "var(--danger-bg)", solid: "var(--danger-solid)", on: "var(--on-danger)" },
        info: { fg: "var(--info-fg)", bg: "var(--info-bg)" },
        refund: { fg: "var(--refund-fg)", bg: "var(--refund-bg)" },
        overlay: "var(--overlay)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        "2xs": ["11px", { lineHeight: "16px" }],
        xs: ["12px", { lineHeight: "16px" }],
        sm: ["13px", { lineHeight: "20px" }],
        base: ["14px", { lineHeight: "20px" }],
        md: ["15px", { lineHeight: "22px" }],
        lead: ["17px", { lineHeight: "26px" }],
        lg: ["18px", { lineHeight: "24px", letterSpacing: "-0.012em" }],
        xl: ["20px", { lineHeight: "28px", letterSpacing: "-0.014em" }],
        "2xl": ["24px", { lineHeight: "32px", letterSpacing: "-0.022em" }],
      },
      fontWeight: { medium: "510", semibold: "590" },
      borderRadius: { xs: "3px", sm: "4px", md: "6px", lg: "8px", xl: "12px" },
      // Ukuran kontrol Rana: tersedia untuk h-, w-, size-, min-w-, dst.
      spacing: { "control-xs": "24px", "control-sm": "28px", "control-md": "32px", "control-lg": "44px", nav: "52px" },
      maxWidth: { content: "1200px" },
      boxShadow: { popover: "var(--shadow-popover)", overlay: "var(--shadow-overlay)", button: "var(--shadow-button)" },
      transitionDuration: { instant: "80ms", fast: "120ms", base: "160ms", slow: "240ms" },
      transitionTimingFunction: {
        standard: "cubic-bezier(0.25, 0.1, 0.25, 1)",
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
        in: "cubic-bezier(0.4, 0, 1, 1)",
      },
      keyframes: {
        "pop-in": { from: { opacity: "0", transform: "scale(.98) translateY(-2px)" }, to: { opacity: "1", transform: "none" } },
        "pop-out": { from: { opacity: "1" }, to: { opacity: "0", transform: "scale(.98)" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-out": { from: { opacity: "1" }, to: { opacity: "0" } },
        "drawer-in": { from: { opacity: "0", transform: "translateX(16px)" }, to: { opacity: "1", transform: "none" } },
        "drawer-out": { from: { opacity: "1" }, to: { opacity: "0", transform: "translateX(16px)" } },
      },
      animation: {
        "pop-in": "pop-in 160ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "pop-out": "pop-out 120ms cubic-bezier(0.4, 0, 1, 1) both",
        "fade-in": "fade-in 160ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-out": "fade-out 120ms cubic-bezier(0.4, 0, 1, 1) both",
        "drawer-in": "drawer-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "drawer-out": "drawer-out 120ms cubic-bezier(0.4, 0, 1, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
