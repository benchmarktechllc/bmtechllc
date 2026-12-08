import type { Metadata } from "next";
import { ProtocolPage } from "../../../concepts/control-room/protocol/ProtocolPage";

export const metadata: Metadata = { title: "Protocol" };

export default function Page() {
  return <ProtocolPage />;
}
