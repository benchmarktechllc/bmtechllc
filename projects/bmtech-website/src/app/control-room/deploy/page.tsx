import type { Metadata } from "next";
import { DeployPage } from "../../../concepts/control-room/deploy/DeployPage";

export const metadata: Metadata = { title: "Deploy" };

export default function Page() {
  return <DeployPage />;
}
