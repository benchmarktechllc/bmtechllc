const BASE =
  "font-heading inline-flex min-h-11 items-center justify-center gap-2 px-6 py-2 text-sm font-semibold tracking-[0.12em] uppercase";

/** Dark filled button for use on the yellow hero band; pair with data-vance-offset="on-accent". */
export const BUTTON_PRIMARY = `${BASE} bg-accent-fg text-accent`;
/** Outline button for use on a yellow band. */
export const BUTTON_OUTLINE_ON_ACCENT = `${BASE} border-accent-fg text-accent-fg border-2`;
/** Yellow filled button for use on the dark ground; pair with data-vance-offset="on-bg" where a shadow is wanted. */
export const BUTTON_ACCENT = `${BASE} bg-accent text-accent-fg`;
/** Outline button for use on the dark ground. */
export const BUTTON_OUTLINE = `${BASE} border-fg text-fg border-2`;
