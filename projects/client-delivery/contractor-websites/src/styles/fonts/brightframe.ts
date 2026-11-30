import { Inter, Space_Grotesk } from "next/font/google";

const display = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-brightframe-display",
});
const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-brightframe-body",
});

/** Class names that define this site's font CSS variables. */
export const brightframeFonts = `${display.variable} ${body.variable}`;
