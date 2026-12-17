/**
 * Default Theme
 * =============
 * This is the built-in "stock" FLYX theme.  It doesn't override any
 * components — it only declares the CSS tokens that match the colours
 * already defined in `globals.css`.  This serves as the **reference
 * implementation** that theme authors can copy and modify.
 *
 * When this theme is active, the frontend looks identical to an
 * unmodified FLYX install.
 */

import type { ThemePackage } from "../types";

const defaultTheme: ThemePackage = {
  id: "default",
  name: "默认主题",
  author: "FLYX Team",
  version: "1.0.0",
  description: "FLYX 内置暖米黄护眼高密度控制台主题",

  tokens: {
    light: {
      "--background": "#f5f0e6",
      "--foreground": "#241f18",
      "--border": "#e3d9c6",
      "--input": "#ddd1ba",
      "--ring": "#c88a2e",
      "--content1": "#fffdf9",
      "--divider": "#e8dfd0",
      "--surface-sidebar": "#eee7d8",
      "--surface-header": "#efe8da",
      "--surface-subtle": "#f8f3e9",

      "--default-50": "#faf6ee",
      "--default-100": "#f2ebdc",
      "--default-200": "#e5dac5",
      "--default-300": "#d5c6ab",
      "--default-400": "#9b8c76",
      "--default-500": "#736553",
      "--default-600": "#564b3d",
      "--default-700": "#3f362b",
      "--default-800": "#2c251d",
      "--default-900": "#1e1913",

      "--primary": "#b45309",
      "--primary-foreground": "#fffdf9",
      "--primary-50": "#fffbeb",
      "--primary-100": "#fef3c7",
      "--primary-200": "#fde68a",
      "--primary-300": "#fcd34d",
      "--primary-400": "#f59e0b",
      "--primary-500": "#d97706",
      "--primary-600": "#b45309",
      "--primary-700": "#92400e",
      "--primary-800": "#78350f",
      "--primary-900": "#451a03",

      "--secondary": "#7e5229",
      "--secondary-foreground": "#fffdf9",
      "--secondary-50": "#faf5ef",
      "--secondary-100": "#f3e7d8",
      "--secondary-200": "#e6d0b4",
      "--secondary-300": "#d4b187",
      "--secondary-400": "#bc8a55",
      "--secondary-500": "#9a6938",
      "--secondary-600": "#7e5229",
      "--secondary-700": "#654021",
      "--secondary-800": "#4e3119",
      "--secondary-900": "#362211",

      "--danger": "#dc2626",
      "--danger-50": "#fef2f2",
      "--danger-100": "#fee2e2",
      "--danger-200": "#fecaca",
      "--danger-300": "#fca5a5",
      "--danger-400": "#f87171",
      "--danger-500": "#ef4444",
      "--danger-600": "#dc2626",
      "--danger-700": "#b91c1c",
      "--danger-800": "#991b1b",
      "--danger-900": "#7f1d1d",

      "--success": "#15803d",
      "--success-50": "#f0fdf4",
      "--success-100": "#dcfce7",
      "--success-200": "#bbf7d0",
      "--success-300": "#86efac",
      "--success-400": "#4ade80",
      "--success-500": "#22c55e",
      "--success-600": "#16a34a",
      "--success-700": "#15803d",
      "--success-800": "#166534",
      "--success-900": "#14532d",

      "--warning": "#d97706",
      "--warning-50": "#fffbeb",
      "--warning-100": "#fef3c7",
      "--warning-200": "#fde68a",
      "--warning-300": "#fcd34d",
      "--warning-400": "#fbbf24",
      "--warning-500": "#f59e0b",
      "--warning-600": "#d97706",
      "--warning-700": "#b45309",
      "--warning-800": "#92400e",
      "--warning-900": "#78350f",
    },

    dark: {
      "--background": "#141210",
      "--foreground": "#f3ede2",
      "--border": "#322c25",
      "--input": "#3c352c",
      "--ring": "#d97706",
      "--content1": "#1c1916",
      "--divider": "#2c2620",
      "--surface-sidebar": "#181512",
      "--surface-header": "#26211c",
      "--surface-subtle": "#231f1a",

      "--default-50": "#1e1b17",
      "--default-100": "#27231e",
      "--default-200": "#332d26",
      "--default-300": "#494137",
      "--default-400": "#7a6f61",
      "--default-500": "#9d907e",
      "--default-600": "#bdb09e",
      "--default-700": "#d8cebf",
      "--default-800": "#eae2d5",
      "--default-900": "#f6f0e6",

      "--primary": "#e59838",
      "--secondary": "#c89b6e",
      "--danger": "#ef4444",
      "--success": "#22c55e",
      "--warning": "#f59e0b",
      "--primary-foreground": "#17120c",
      "--secondary-foreground": "#17120c",
      "--primary-50": "#451a03",
      "--primary-100": "#78350f",
      "--primary-200": "#92400e",
      "--primary-300": "#b45309",
      "--primary-400": "#d97706",
      "--primary-500": "#e59838",
      "--primary-600": "#f59e0b",
      "--primary-700": "#fbbf24",
      "--primary-800": "#fcd34d",
      "--primary-900": "#fef3c7",
      "--secondary-50": "#362211",
      "--secondary-100": "#4e3119",
      "--secondary-200": "#654021",
      "--secondary-300": "#7e5229",
      "--secondary-400": "#9a6938",
      "--secondary-500": "#c89b6e",
      "--secondary-600": "#d4b187",
      "--secondary-700": "#e6d0b4",
      "--secondary-800": "#f3e7d8",
      "--secondary-900": "#faf5ef",
    },
  },

  // No component/layout/page overrides — uses all defaults.
};

export default defaultTheme;
