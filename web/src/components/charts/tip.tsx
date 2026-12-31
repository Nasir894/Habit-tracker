"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface TipState {
  x: number;
  y: number;
  value: string;
  label: string;
}

/** One small tooltip shared by every mark in a chart, for pointer and keyboard. */
export function useTip(): {
  show: (target: Element, value: string, label: string) => void;
  hide: () => void;
  tip: ReactNode;
} {
  const [state, setState] = useState<TipState | null>(null);
  const open = state !== null;
  // It is placed on the screen, not the page, so it would drift away from its mark.
  useEffect(() => {
    if (!open) return;
    const close = () => setState(null);
    window.addEventListener("scroll", close, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", close, { capture: true });
  }, [open]);
  return {
    show: (target, value, label) => {
      const box = target.getBoundingClientRect();
      const x = Math.min(Math.max(box.left + box.width / 2, 96), window.innerWidth - 96);
      setState({ x, y: box.top - 6, value, label });
    },
    hide: () => setState(null),
    tip:
      state &&
      createPortal(
        <div
          role="status"
          className="pointer-events-none fixed z-50 max-w-48 -translate-x-1/2 -translate-y-full rounded-md bg-foreground px-2.5 py-1.5 text-center text-xs text-background shadow-md"
          style={{ left: state.x, top: state.y }}
        >
          <p className="font-semibold">{state.value}</p>
          <p className="opacity-75">{state.label}</p>
        </div>,
        document.body,
      ),
  };
}
