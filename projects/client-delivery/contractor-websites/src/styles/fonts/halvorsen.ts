import { Archivo, IBM_Plex_Sans } from "next/font/google";

const display = Archivo({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-halvorsen-display",
});
const body = IBM_Plex_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-halvorsen-body",
});

/** Class names that define this site's font CSS variables. */
export const halvorsenFonts = `${display.variable} ${body.variable}`;
