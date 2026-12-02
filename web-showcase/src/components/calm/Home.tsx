"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { ApexMark } from "./ApexMark";
import { CIcon, type CIconName } from "./icons";

const EASE = [0.23, 1, 0.32, 1] as const;
const SPRING = { type: "spring", stiffness: 520, damping: 30 } as const;

export type QuickMode = "auto" | "flash" | "flagship" | "local";

const MODES: { id: QuickMode; label: string; hint: string; full: string }[] = [
  { id: "auto", label: "Auto", hint: "Picks the best engine for every message", full: "Auto: smart router" },
  { id: "flash", label: "Flash", hint: "Instant answers from low-latency models", full: "Flash: instant low-latency models" },
  { id: "flagship", label: "Flagship", hint: "Deep reasoning from frontier models", full: "Flagship: deep reasoning" },
  { id: "local", label: "Local", hint: "Private and offline, running on this phone", full: "Local: on-device, offline" },
];

/** Compact starters. Tapping one fills the composer (it never sends), so the user can finish the sentence. */
export const STARTERS: { id: string; label: string; icon: CIconName; prompt: string }[] = [
  { id: "pptx", label: "Presentation (.PPTX)", icon: "layers", prompt: "Create a 6-slide presentation (a title, then 3 short bullets per slide) about " },
  { id: "pdf", label: "Summarize PDF", icon: "file", prompt: "Summarize the attached PDF in 5 key points, then list any action items." },
  { id: "web", label: "Interactive Web App", icon: "code", prompt: "Build an interactive single-file web app (HTML, CSS and JavaScript) that " },
  { id: "math", label: "Math & Data Table", icon: "sparkle", prompt: "Explain with LaTeX equations and a comparison table: " },
];

function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Quick-mode selector: a four-way segmented pill whose ink thumb slides between options on the `cubic-bezier(0.23,1,0.32,1)` curve. */
export function ModePill({ mode, onMode }: { mode: QuickMode; onMode: (m: QuickMode) => void }) {
  const i = Math.max(0, MODES.findIndex((m) => m.id === mode));
  return (
    <div role="radiogroup" aria-label="Quick mode" data-testid="mode-pill" className="mode-pill relative grid w-full max-w-[340px] grid-cols-4 rounded-full p-1">
      <span aria-hidden="true" data-testid="mode-thumb" className="mode-thumb pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-[#18181b] dark:bg-[#ececf0]" style={{ width: "calc((100% - 8px) / 4)", transform: `translateX(${i * 100}%)`, transition: "transform .5s cubic-bezier(0.23,1,0.32,1)" }} />
      {MODES.map((m) => {
        const on = m.id === mode;
        return (
          <button key={m.id} type="button" role="radio" aria-checked={on} aria-label={m.full} data-testid={`mode-${m.id}`} data-on={on} onClick={() => onMode(m.id)} className={`relative z-[1] h-9 rounded-full text-[13px] font-medium transition-colors duration-300 active:scale-[0.96] ${on ? "text-[#fafafa] dark:text-[#18181b]" : "text-zinc-600 dark:text-zinc-300"}`}>
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

interface Props {
  mode: QuickMode;
  onMode: (m: QuickMode) => void;
  onFill: (text: string) => void;
  recent?: { id: string; title: string } | null;
  onContinue: (id: string) => void;
}

/** Empty chat: a living emblem, a time-of-day greeting, a one-tap speed/mode switch, four compact starters and a way back into the last chat. */
export function Home({ mode, onMode, onFill, recent, onContinue }: Props) {
  const [hello, setHello] = useState("Hello");
  useEffect(() => {
    setHello(greeting());
    const t = window.setInterval(() => setHello(greeting()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const hint = MODES.find((m) => m.id === mode)?.hint ?? "";
  const title = recent?.title.trim();

  return (
    <div className="relative mx-auto flex h-full w-full max-w-[560px] flex-col items-center justify-center px-5 pb-6 text-center" data-testid="home-empty">
      <div className="hero-glow" aria-hidden="true" />
      <motion.div className="hero-emblem relative grid h-[76px] w-[76px] place-items-center rounded-[24px]" initial={{ opacity: 0, scale: 0.9, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }} data-testid="hero-emblem">
        <ApexMark size={48} className="rounded-[15px]" title="Apex" />
      </motion.div>

      <motion.h1 className="mt-6 text-[28px] font-medium leading-tight tracking-[-0.03em]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }} data-testid="greeting">
        {hello}
      </motion.h1>
      <motion.p className="mt-1.5 max-w-[34ch] text-[14.5px] leading-snug text-zinc-600 dark:text-zinc-400" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.18 }}>
        On-device local intelligence &amp; instant cloud studio
      </motion.p>

      <motion.div className="mt-6 flex w-full flex-col items-center" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.26 }}>
        <ModePill mode={mode} onMode={onMode} />
        <p className="mt-2 h-4 text-[12px] text-zinc-500 dark:text-zinc-400" aria-live="polite" data-testid="mode-hint">{hint}</p>
      </motion.div>

      <motion.div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2" initial="hide" animate="show" variants={{ hide: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.34 } } }} data-testid="starter-chips">
        {STARTERS.map((s) => (
          <motion.button key={s.id} type="button" data-testid={`starter-${s.id}`} variants={{ hide: { opacity: 0, y: 8, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: SPRING } }} whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} onClick={() => onFill(s.prompt)} className="starter-chip inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium text-zinc-700 dark:text-zinc-200">
            <CIcon name={s.icon} size={14} className="shrink-0 opacity-70" />
            {s.label}
          </motion.button>
        ))}
      </motion.div>

      {title && recent && (
        <motion.button type="button" data-testid="continue-chip" onClick={() => onContinue(recent.id)} className="starter-chip mt-3 inline-flex h-8 max-w-full items-center gap-1.5 rounded-full px-3.5 text-[12.5px] text-zinc-600 dark:text-zinc-300" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.55 }} whileTap={{ scale: 0.95 }}>
          <span className="shrink-0 text-zinc-500 dark:text-zinc-400">Continue:</span>
          <span className="min-w-0 truncate font-medium text-zinc-800 dark:text-zinc-100">{title}</span>
          <CIcon name="arrow" size={13} className="shrink-0 opacity-70" />
        </motion.button>
      )}
    </div>
  );
}
