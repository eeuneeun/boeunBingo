"use client";

import { useEffect } from "react";
import { startPresence } from "@/lib/siteStats";

/** 어느 페이지에 있든 "접속 중"으로 잡히도록, 공통 레이아웃에 한 번만 넣어 두는 보이지 않는 컴포넌트 */
export default function PresenceBeacon() {
  useEffect(() => {
    startPresence();
  }, []);
  return null;
}
