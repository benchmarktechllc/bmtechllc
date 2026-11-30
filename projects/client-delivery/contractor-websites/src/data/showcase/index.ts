import { parseShowcaseCards } from "../../lib/showcase";
import type { ShowcaseCard, SiteId } from "@/lib/types";
import cardsJson from "./cards.json";

export const showcaseCards: ShowcaseCard[] = parseShowcaseCards(cardsJson);

export function getShowcaseCard(site: SiteId): ShowcaseCard {
  const card = showcaseCards.find((c) => c.site === site);
  if (!card) throw new Error(`No showcase card for site: ${site}`);
  return card;
}
