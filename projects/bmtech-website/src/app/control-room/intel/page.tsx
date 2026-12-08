import type { Metadata } from "next";
import { IntelPage } from "../../../concepts/control-room/intel/IntelPage";

export const metadata: Metadata = { title: "Intel" };

export default function Page() {
  return <IntelPage />;
}
