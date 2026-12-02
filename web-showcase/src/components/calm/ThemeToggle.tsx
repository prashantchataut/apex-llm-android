"use client";

import { useAppearance } from "@/lib/appearance";
import type { CalmMode } from "@/lib/store";
import { CIcon } from "./icons";
import { Segmented } from "./Segmented";

const OPTS = (iconOnly: boolean) => [
  { id: "system" as CalmMode, label: "System", icon: <CIcon name="gear" size={15} />, iconOnly },
  { id: "light" as CalmMode, label: "Light", icon: <CIcon name="sun" size={15} />, iconOnly },
  { id: "dark" as CalmMode, label: "Dark", icon: <CIcon name="moon" size={15} />, iconOnly },
];

/** System / Light / Dark. `compact` = icon-only, for site headers. */
export function ThemeToggle({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const { mode, setMode } = useAppearance();
  return <Segmented label="Theme" value={mode} onChange={setMode} options={OPTS(compact)} fit={!compact} className={`${compact ? "apx-seg-compact" : ""} ${className}`} />;
}
