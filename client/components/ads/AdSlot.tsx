// components/ads/AdSlot.tsx
"use client";

import { useEffect, useRef, useState } from "react";

export function AdSlot({
  slot,
  className = "",
}: {
  slot: string;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || pushedRef.current) return;
    try {
      const adsbygoogle = (window as unknown as { adsbygoogle?: unknown[] })
        .adsbygoogle;
      if (Array.isArray(adsbygoogle)) {
        adsbygoogle.push({});
        pushedRef.current = true;
      }
    } catch {
      // 광고 차단기/초기화 타이밍 무시
    }
  }, [mounted]);

  if (!mounted) return <div className={className} aria-hidden="true" />;

  return (
    <div className={className} suppressHydrationWarning>
      <ins
        className="adsbygoogle block"
        data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
