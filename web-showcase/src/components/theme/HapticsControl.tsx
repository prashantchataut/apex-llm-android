"use client";

import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/calm/Segmented";
import { hapticsSupported, setHapticLevel, type HapticLevel } from "@/lib/haptics";
import { useHapticLevel } from "@/lib/useHaptics";

const LEVELS: { id: HapticLevel; label: string; note: string }[] = [
  { id: "off", label: "Off", note: "No vibration (default)" },
  { id: "subtle", label: "Subtle", note: "Soft taps on buttons only. No buzzing while typing or streaming" },
  { id: "crisp", label: "Normal", note: "Full-strength taps plus light ticks while a reply streams" },
];

/** Settings: haptic intensity (Off / Subtle / Normal). Selecting a level plays a detent so you can feel it. */
export function HapticsControl() {
  const level = useHapticLevel();
  const note = LEVELS.find((l) => l.id === level)?.note;
  return (
    <div>
      <Segmented<HapticLevel>
        label="Haptic intensity"
        value={level}
        onChange={setHapticLevel}
        options={LEVELS.map((l) => ({ id: l.id, label: l.label, icon: l.id === "off" ? undefined : <Icon name="vibrate" size={15} /> }))}
      />
      <p className="mt-2 pl-1 text-[12px] text-[rgb(var(--ink-rgb)/var(--ink-3-a))]">{note}{!hapticsSupported() && level !== "off" ? " · this device or browser has no vibration motor" : ""}</p>
    </div>
  );
}
