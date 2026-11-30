import { Barlow, Barlow_Condensed } from "next/font/google";

const display = Barlow_Condensed({
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
  variable: "--font-cinderwell-display",
});
const body = Barlow({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
  variable: "--font-cinderwell-body",
});

/** Class names that define this site's font CSS variables. */
export const cinderwellFonts = `${display.variable} ${body.variable}`;
