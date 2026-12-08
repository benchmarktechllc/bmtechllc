import type { Metadata } from "next";
import { MethodPage } from "../../../concepts/blueprint/method/MethodPage";

export const metadata: Metadata = { title: "Method" };

export default function Page() {
  return <MethodPage />;
}
