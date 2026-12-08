import type { Metadata } from "next";
import { WorkPage } from "../../../concepts/blueprint/work/WorkPage";

export const metadata: Metadata = { title: "Work" };

export default function Page() {
  return <WorkPage />;
}
