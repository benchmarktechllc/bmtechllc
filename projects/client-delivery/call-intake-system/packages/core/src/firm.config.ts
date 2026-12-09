/**
 * Firm-specific values. This file is the only place firm text lives.
 * Later slices add the timezone, office hours, slot settings, fee statement,
 * closing line and consent wording here.
 */
export const firm = {
  firmName: "Gavelhead",
} as const;

export type FirmConfig = typeof firm;
