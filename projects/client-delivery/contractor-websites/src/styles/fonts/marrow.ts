import { Cormorant_Garamond, Jost } from "next/font/google";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-marrow-display",
});
const body = Jost({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-marrow-body",
});

/** Class names that define this site's font CSS variables. */
export const marrowFonts = `${display.variable} ${body.variable}`;
