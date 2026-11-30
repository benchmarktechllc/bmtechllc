import { Instrument_Serif, Public_Sans } from "next/font/google";

const display = Instrument_Serif({
  subsets: ["latin"],
  display: "swap",
  weight: "400",
  variable: "--font-vance-display",
});
const body = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-vance-body",
});

/** Class names that define this site's font CSS variables. */
export const vanceFonts = `${display.variable} ${body.variable}`;
