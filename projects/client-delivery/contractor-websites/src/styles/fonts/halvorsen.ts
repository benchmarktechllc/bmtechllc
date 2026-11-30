import { Playfair_Display, Hanken_Grotesk } from "next/font/google";

const display = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-halvorsen-display",
});
const body = Hanken_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-halvorsen-body",
});

/** Class names that define this site's font CSS variables. */
export const halvorsenFonts = `${display.variable} ${body.variable}`;
