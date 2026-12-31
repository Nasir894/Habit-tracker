"use client";

import { useEffect } from "react";

/** Lets the app open without a connection. Renders nothing. */
export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app still works online without it.
      });
    }
    // Asks the browser not to clear the saved habits when space runs low.
    void navigator.storage?.persist?.();
  }, []);
  return null;
}
