"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page every 20 seconds while it is being looked at. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
