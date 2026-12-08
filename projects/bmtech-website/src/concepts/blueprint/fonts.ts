import localFont from "next/font/local";

// Self-hosted (OFL) files in ./fonts; no font is requested at runtime.
const serif = localFont({
  src: [
    { path: "./fonts/SourceSerif4-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/SourceSerif4-Semibold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--bpf-serif",
  display: "swap",
});
const sans = localFont({
  src: [
    { path: "./fonts/IBMPlexSans-Regular-Latin1.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-SemiBold-Latin1.woff2", weight: "600", style: "normal" },
  ],
  variable: "--bpf-sans",
  display: "swap",
});
const mono = localFont({
  src: [{ path: "./fonts/IBMPlexMono-Regular-Latin1.woff2", weight: "400", style: "normal" }],
  variable: "--bpf-mono",
  display: "swap",
});

export const blueprintFontClasses = `${serif.variable} ${sans.variable} ${mono.variable}`;
