import type { Metadata } from "next";
import { MissionsPage } from "../../../concepts/control-room/missions/MissionsPage";

export const metadata: Metadata = { title: "Missions" };

export default function Page() {
  return <MissionsPage />;
}
