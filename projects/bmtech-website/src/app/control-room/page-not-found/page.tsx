import type { Metadata } from "next";
import { ControlRoomNotFound } from "../../../concepts/control-room/not-found/ControlRoomNotFound";

// Built as a normal page, then copied to out/control-room/404.html by scripts/concept-404.mjs.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ControlRoomNotFound />;
}
