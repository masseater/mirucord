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

/**
 * @hime5 site.theme.theme
 * @stability experimental
 */
export const theme = defineTheme({
  colorScheme: "dark",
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
  },
  radius: "lg",
  fonts: { body: "zen-kaku-gothic-new", display: "m-plus-rounded-1c", mono: "ibm-plex-mono" },
  headingWeight: "bold",
});
