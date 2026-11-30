import { Poppins, Open_Sans } from "next/font/google";

const display = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-marrow-display",
});
const body = Open_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-marrow-body",
});

/** Class names that define this site's font CSS variables. */
export const marrowFonts = `${display.variable} ${body.variable}`;
