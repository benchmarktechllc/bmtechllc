import type { Metadata } from "next";
import { CatalogPage } from "../../../concepts/blueprint/catalog/CatalogPage";

export const metadata: Metadata = { title: "Catalog" };

export default function Page() {
  return <CatalogPage />;
}
