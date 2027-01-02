import { defineTheme } from "@r_masseater/plover/theme";

/** @hime5 site.theme.ink */
const INK = { lightness: 0.32, chroma: 0.043, hue: 280 };
/** @hime5 site.theme.bright */
const BRIGHT = { lightness: 0.98, chroma: 0.01, hue: 310 };
/** @hime5 site.theme.foreground */
const FOREGROUND = { lightness: 0.93, chroma: 0.02, hue: 310 };
/** @hime5 site.theme.quiet */
const QUIET = { lightness: 0.76, chroma: 0.04, hue: 305 };
/** @hime5 site.theme.raised */
const RAISED = { lightness: 0.38, chroma: 0.06, hue: 300 };
/** @hime5 site.theme.line */
const LINE = { lightness: 0.41, chroma: 0.055, hue: 300 };
/** @hime5 site.theme.panel */
const PANEL = { lightness: 0.26, chroma: 0.05, hue: 300 };
/** @hime5 site.theme.bubble */
const BUBBLE = { lightness: 0.35, chroma: 0.055, hue: 300 };
/** @hime5 site.theme.mint */
const MINT = { lightness: 0.93, chroma: 0.06, hue: 170 };
/** @hime5 site.theme.butter */
const BUTTER = { lightness: 0.96, chroma: 0.05, hue: 92 };
/** @hime5 site.theme.coral */
const CORAL = { lightness: 0.85, chroma: 0.07, hue: 18 };
/** @hime5 site.theme.lavender */
const LAVENDER = { lightness: 0.94, chroma: 0.04, hue: 316 };
/** @hime5 site.theme.rail */
const RAIL = { lightness: 0.22, chroma: 0.045, hue: 300 };
/** @hime5 site.theme.highlight */
const HIGHLIGHT = { lightness: 0.37, chroma: 0.06, hue: 85 };
/** @hime5 site.theme.mention */
const MENTION = { lightness: 0.85, chroma: 0.11, hue: 90 };
/** @hime5 site.theme.lavender-deep */
const LAVENDER_DEEP = { lightness: 0.84, chroma: 0.112, hue: 316 };
/** @hime5 site.theme.pink */
const PINK = { lightness: 0.94, chroma: 0.03, hue: 21 };
/** @hime5 site.theme.pink-deep */
const PINK_DEEP = { lightness: 0.85, chroma: 0.07, hue: 18 };
/** @hime5 site.theme.butter-deep */
const BUTTER_DEEP = { lightness: 0.87, chroma: 0.109, hue: 90 };
/** @hime5 site.theme.sky-deep */
const SKY_DEEP = { lightness: 0.86, chroma: 0.063, hue: 215 };
/** @hime5 site.theme.milk */
const MILK = { lightness: 0.995, chroma: 0.005, hue: 95 };
/** @hime5 site.theme.cream */
const CREAM = { lightness: 0.985, chroma: 0.014, hue: 95 };
/** @hime5 site.theme.news */
const NEWS = { lightness: 0.72, chroma: 0.15, hue: 15 };
/** @hime5 site.theme.link */
const LINK = { lightness: 0.78, chroma: 0.11, hue: 215 };
/** @hime5 site.theme.online */
const ONLINE = { lightness: 0.78, chroma: 0.13, hue: 165 };

/** @hime5 site.theme.color-scheme */
const COLOR_SCHEME = "dark";

/**
 * @hime5 site.theme.theme
 * @stability experimental
 */
export const theme = defineTheme({
  colorScheme: COLOR_SCHEME,
  dark: {
    background: { lightness: 0.3, chroma: 0.052, hue: 300 },
    foreground: FOREGROUND,
    card: { surface: PANEL, foreground: FOREGROUND },
    popover: { surface: PANEL, foreground: FOREGROUND },
    primary: {
      surface: { lightness: 0.5, chroma: 0.16, hue: 310 },
      foreground: BRIGHT,
      text: { lightness: 0.84, chroma: 0.112, hue: 316 },
    },
    secondary: { surface: BUBBLE, foreground: BRIGHT },
    muted: { surface: RAISED, foreground: FOREGROUND, text: QUIET },
    accent: { surface: RAISED, foreground: BRIGHT },
    destructive: { surface: CORAL, foreground: INK, text: CORAL },
    warning: { surface: BUTTER, foreground: INK, text: BUTTER },
    success: { surface: MINT, foreground: INK, text: MINT },
    border: LINE,
    input: { lightness: 0.64, chroma: 0.05, hue: 300 },
    ring: { lightness: 0.78, chroma: 0.11, hue: 215 },
  },
  tones: {
    sky: { dark: { surface: { lightness: 0.94, chroma: 0.035, hue: 215 }, foreground: INK } },
    lavender: { dark: { surface: LAVENDER, foreground: INK } },
    lavenderDeep: { dark: { surface: LAVENDER_DEEP, foreground: INK, text: LAVENDER_DEEP } },
    pink: { dark: { surface: PINK, foreground: INK } },
    pinkDeep: { dark: { surface: PINK_DEEP, foreground: INK, text: PINK_DEEP } },
    butterDeep: { dark: { surface: BUTTER_DEEP, foreground: INK, text: BUTTER_DEEP } },
    skyDeep: { dark: { surface: SKY_DEEP, foreground: INK, text: SKY_DEEP } },
    milk: { dark: { surface: MILK, foreground: INK } },
    cream: { dark: { surface: CREAM, foreground: INK } },
    ink: { dark: { surface: INK, foreground: MILK } },
    rail: { dark: { surface: RAIL, foreground: BRIGHT } },
    highlight: { dark: { surface: HIGHLIGHT, foreground: BRIGHT, border: MENTION } },
    news: { dark: { surface: NEWS, foreground: RAIL, text: NEWS } },
    link: { dark: { surface: LINK, foreground: INK, text: LINK } },
    online: { dark: { surface: ONLINE, foreground: INK, text: ONLINE } },
  },
  radius: "lg",
  fonts: { body: "zen-kaku-gothic-new", display: "zen-maru-gothic", mono: "jetbrains-mono" },
  headingWeight: "black",
});
