import localFont from "next/font/local";

// Self-hosted Geist (OFL 1.1, licence in ./fonts); variable weight, Latin subset. No font is requested at runtime.
const sans = localFont({
  src: [{ path: "./fonts/Geist-Latin-Variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--crf-sans",
  display: "swap",
});
const mono = localFont({
  src: [{ path: "./fonts/GeistMono-Latin-Variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--crf-mono",
  display: "swap",
});

export const controlRoomFontClasses = `${sans.variable} ${mono.variable}`;
