import type { Metadata } from "next";
import type { ReactNode } from "react";
import { controlRoomFontClasses } from "../../concepts/control-room/fonts";
import { ControlRoomShell } from "../../concepts/control-room/shell/ControlRoomShell";

export const metadata: Metadata = {
  title: { template: "%s · Control Room", default: "Control Room" },
};

export default function ControlRoomLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-concept="control-room"
      className={`${controlRoomFontClasses} min-h-dvh bg-cr-bg font-cr-sans text-cr-ink`}
    >
      <ControlRoomShell>{children}</ControlRoomShell>
    </div>
  );
}
