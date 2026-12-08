import type { Metadata } from "next";
import { AssessPage } from "../../../concepts/blueprint/assess/AssessPage";

export const metadata: Metadata = { title: "Assess" };

export default function Page() {
  return <AssessPage />;
}
