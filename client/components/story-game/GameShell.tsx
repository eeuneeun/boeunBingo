import type { ReactNode } from "react";
import { storyFont } from "@/lib/story-game-fonts";

export default function GameShell({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${storyFont.variable} min-h-screen bg-[#EDF0F7] text-slate-900`}
    >
      {children}
    </div>
  );
}
