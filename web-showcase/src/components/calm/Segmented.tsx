"use client";

import { motion } from "framer-motion";
import { useId, type ReactNode } from "react";
import { haptic } from "@/lib/haptics";

export interface SegOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  /** Hide the label visually (icon-only) but keep it for screen readers. */
  iconOnly?: boolean;
}

/**
 * The one segmented control (theme, haptics, model tabs). The selected pill is a solid ink fill with canvas-coloured text
 * (zinc-900 on white in light, zinc-100 on near-black in dark) so contrast holds in both modes. Never light-on-light.
 */
export function Segmented<T extends string>({ label, value, onChange, options, fit = true, className = "" }: { label: string; value: T; onChange: (v: T) => void; options: SegOption<T>[]; fit?: boolean; className?: string }) {
  const gid = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`apx-seg ${fit ? "apx-seg-fit" : ""} ${className}`} style={fit ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} aria-label={o.iconOnly ? o.label : undefined} title={o.iconOnly ? o.label : undefined} data-on={on} onClick={() => { haptic("detentClick"); onChange(o.id); }}>
            {on && <motion.span layoutId={`seg-${gid}`} className="apx-seg-thumb" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            {o.icon}
            {!o.iconOnly && <span className="truncate">{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
