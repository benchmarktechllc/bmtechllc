import type { Metadata } from "next";
import { AgentsPage } from "../../../concepts/control-room/agents/AgentsPage";

export const metadata: Metadata = { title: "Agents" };

export default function Page() {
  return <AgentsPage />;
}
