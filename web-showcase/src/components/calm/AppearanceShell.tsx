"use client";

import type { ReactNode } from "react";
import { useAppearance } from "@/lib/appearance";

/** `.calm` surface that follows System / Light / Dark. Used by the server-rendered landing page. */
export function AppearanceShell({ className, children }: { className?: string; children: ReactNode }) {
  const { resolved } = useAppearance();
  return (
    <div className={className} data-cmode={resolved}>
      {children}
    </div>
  );
}
