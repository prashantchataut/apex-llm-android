"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { readAttachment, TEXT_ACCEPT, type Attachment } from "@/lib/attachments";
import { getGithubToken } from "@/lib/skills";
import { getSelectedRepo } from "@/lib/github-auth";
import { drainAttachments, onAttachQueued } from "@/lib/pending-attach";
import { useVoice } from "@/components/app/useVoice";
import { CIcon } from "./icons";
import { Sheet } from "./Chrome";
import { RepoBrowser } from "./RepoBrowser";

export interface ComposerHandle {
  attach: () => void;
  voice: () => void;
  focus: () => void;
  /** Put text in the field (never sends), focus it with the caret at the end and play a small spring pop. */
  fill: (text: string) => void;
}

interface Props {
  ref?: Ref<ComposerHandle>;
  compact: boolean;
  value: string;
  setValue: (v: string) => void;
  busy: boolean;
  onStop: () => void;
  onSend: (text: string, atts: Attachment[], voiceMs?: number) => void;
  imageMode: boolean;
  setImageMode: (v: boolean) => void;
}

/**
 * One calm composer, same on the empty screen and mid-chat: a single "+" (PDF / image / GitHub file) on the left,
 * the auto-growing field in the middle, and one trailing button that is the mic while the field is empty and morphs
 * into the send arrow as soon as there is something to send (or a stop square while Apex is answering).
 */
export function Composer({ ref, compact, value, setValue, busy, onStop, onSend, imageMode, setImageMode }: Props) {
  const [atts, setAtts] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState<null | "plus">(null);
  const [gh, setGh] = useState(false);
  const [pop, setPop] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const t0 = useRef(0);
  const spoken = useRef<{ text: string; ms: number } | null>(null);

  const commitVoice = useCallback(
    (text: string) => {
      spoken.current = { text: text.trim(), ms: Math.max(1000, performance.now() - t0.current) };
      setValue(value ? `${value} ${text}` : text);
    },
    [setValue, value],
  );
  const base = useRef("");
  const { voice, toggleVoice } = useVoice(commitVoice, (t) => setValue(base.current ? `${base.current} ${t}` : t));
  const toggleMic = () => {
    if (!voice.recording) {
      t0.current = performance.now();
      base.current = value.trim();
    }
    void toggleVoice();
  };

  useImperativeHandle(ref, () => ({
    attach: () => fileRef.current?.click(),
    voice: toggleMic,
    focus: () => textRef.current?.focus(),
    fill: (text: string) => {
      setValue(text);
      setPop(false);
      requestAnimationFrame(() => {
        setPop(true);
        const el = textRef.current;
        if (el) {
          el.focus({ preventScroll: true });
          el.setSelectionRange(text.length, text.length);
        }
        window.setTimeout(() => setPop(false), 620);
      });
    },
  }));

  useEffect(() => {
    const drain = () => {
      const q = drainAttachments();
      if (!q.length) return;
      void Promise.all(q.map((x) => readAttachment(new File([x.text], x.name, { type: "text/plain" }), "text"))).then((read) => setAtts((a) => [...a, ...read]));
    };
    drain();
    return onAttachQueued(() => {
      drain();
      setGh(false);
    });
  }, []);

  const pick = async (files: FileList | null, kind: "text" | "image") => {
    if (!files) return;
    const read = await Promise.all([...files].slice(0, 4).map((f) => readAttachment(f, kind)));
    setAtts((a) => [...a, ...read]);
    setMenu(null);
  };

  const canSend = (value.trim().length > 0 || atts.length > 0) && !voice.recording;
  const submit = () => {
    if (busy || !canSend) return;
    const ms = spoken.current && spoken.current.text === value.trim() ? spoken.current.ms : undefined;
    onSend(value, atts, ms);
    setValue("");
    setAtts([]);
    setMenu(null);
    spoken.current = null;
  };
  /** Deterministic auto-resize: 40px floor, 200px ceiling, then the field scrolls and keeps the caret line in view. */
  const grow = useCallback(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    const sh = el.scrollHeight;
    el.style.height = `${Math.min(Math.max(sh, 40), 200)}px`;
    el.style.overflowY = sh > 200 ? "auto" : "hidden";
    if (sh > 200 && document.activeElement === el) el.scrollTop = el.scrollHeight;
  }, []);
  useLayoutEffect(grow, [value, grow]);
  useEffect(() => {
    window.addEventListener("resize", grow);
    return () => window.removeEventListener("resize", grow);
  }, [grow]);

  const placeholder = imageMode ? "Describe the image you want…" : "Message Apex";
  const field = (rows: number) => (
    <textarea
      ref={textRef}
      value={value}
      rows={rows}
      aria-label="Message"
      placeholder={busy ? "Apex is answering…" : placeholder}
      onChange={(e) => {
        setValue(e.target.value);
      }}
      onInput={grow}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          submit();
        }
      }}
      data-testid="composer-input" className="bare block min-h-[40px] w-full flex-1 resize-none overflow-y-hidden bg-transparent py-2 text-[15.5px] leading-6 outline-none placeholder:text-[rgb(var(--ink-rgb)/0.42)]"
    />
  );

  const hasInput = value.trim().length > 0 || atts.length > 0;
  const slot: "stop" | "send" | "mic" = busy ? "stop" : hasInput && !voice.recording ? "send" : "mic";
  const micLabel = voice.recording ? "Stop dictation" : "Dictate with your voice";

  const chips = (atts.length > 0 || imageMode || voice.recording || voice.busy || voice.notice) && (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1">
      {imageMode && (
        <span className="calm-chip" style={{ background: "var(--halo-a)", color: "var(--halo-ink)" }}>
          <CIcon name="image" size={13} /> Image mode
          <button type="button" aria-label="Turn off image mode" onClick={() => setImageMode(false)} className="-mr-1 grid h-5 w-5 place-items-center rounded-full">
            <CIcon name="x" size={12} />
          </button>
        </span>
      )}
      {atts.map((a) => (
        <span key={a.id} className="calm-chip" title={a.error ?? `${a.tokens} tokens`}>
          <CIcon name={a.kind === "image" ? "image" : "file"} size={13} /> <span className="max-w-[120px] truncate">{a.name}</span>
          {a.error ? <span className="text-[var(--bad)]">!</span> : <span className="tnum opacity-60">~{a.tokens}</span>}
          <button type="button" aria-label={`Remove ${a.name}`} onClick={() => setAtts((x) => x.filter((y) => y.id !== a.id))} className="-mr-1 grid h-5 w-5 place-items-center rounded-full">
            <CIcon name="x" size={12} />
          </button>
        </span>
      ))}
      {voice.recording && (
        <span className="calm-chip" style={{ color: "var(--bad)" }} role="status">
          Listening. Tap the mic to finish{voice.transcript ? ` · “${voice.transcript.slice(-40)}”` : ""}
        </span>
      )}
      {voice.busy && <span className="calm-chip">Transcribing…</span>}
      {!voice.recording && !voice.busy && voice.notice && <span role="status" data-testid="voice-notice" className="calm-chip !h-auto max-w-full !whitespace-normal py-1.5 text-[12.5px] leading-snug">{voice.notice}</span>}
    </div>
  );

  const plusItems = [
    { l: "Attach PDF", i: "file" as const, f: () => { setMenu(null); pdfRef.current?.click(); } },
    { l: "Upload image", i: "image" as const, f: () => { setMenu(null); photoRef.current?.click(); } },
    { l: "GitHub file", i: "code" as const, f: () => { setMenu(null); setGh(true); } },
  ];
  const plusMenu = (
    <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6 }} transition={{ type: "spring", stiffness: 420, damping: 32 }} className="calm-card absolute bottom-full left-0 z-20 mb-2 w-[210px] p-1.5" role="menu" aria-label="Add" data-testid="plus-menu">
      {plusItems.map((x) => (
        <button key={x.l} type="button" role="menuitem" onClick={x.f} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[14px] hover:bg-[var(--surface-2)]">
          <CIcon name={x.i} size={17} /> {x.l}
        </button>
      ))}
    </motion.div>
  );

  const repo = typeof window === "undefined" ? "" : getSelectedRepo();

  return (
    <div className="relative">
      <input ref={pdfRef} type="file" accept="application/pdf,.pdf" hidden data-testid="pdf-input" onChange={(e) => { const f = e.target.files?.[0]; if (f) window.dispatchEvent(new CustomEvent("apex:open-pdf", { detail: f })); e.target.value = ""; }} />
      <input ref={fileRef} type="file" multiple accept={TEXT_ACCEPT} hidden onChange={(e) => { void pick(e.target.files, "text"); e.target.value = ""; }} />
      <input ref={photoRef} type="file" accept="image/*" hidden data-testid="photo-input" onChange={(e) => { void pick(e.target.files, "image"); e.target.value = ""; }} />
      {menu === "plus" && <div className="fixed inset-0 z-10" aria-hidden="true" onClick={() => setMenu(null)} />}
      <AnimatePresence>{menu === "plus" && plusMenu}</AnimatePresence>

      <Sheet open={gh} onClose={() => setGh(false)} title="Attach a GitHub file">
        <div className="px-2 pb-2 text-[14px]">
          {repo ? (
            <RepoBrowser repo={repo} token={getGithubToken()} />
          ) : (
            <>
              <p className="py-2 text-[13px] text-[rgb(var(--ink-rgb)/var(--ink-3-a))]">Connect GitHub and pick a repository first, then any file can be attached here.</p>
              <button type="button" className="calm-btn" data-primary="true" onClick={() => { setGh(false); window.dispatchEvent(new CustomEvent("apex:goto", { detail: "mcp" })); }}>Connect GitHub</button>
            </>
          )}
        </div>
      </Sheet>

      <div className={compact ? "" : "px-0.5"}>
        {chips}
        <div className="dock-pill items-end" data-testid="composer" data-pop={pop}>
          <button type="button" className="ibtn mb-px self-end" aria-label="Add PDF, image or GitHub file" aria-expanded={menu === "plus"} aria-haspopup="menu" data-testid="plus-btn" data-on={menu === "plus"} onClick={() => setMenu(menu === "plus" ? null : "plus")}>
            <CIcon name="plus" size={20} style={{ transform: menu === "plus" ? "rotate(45deg)" : undefined, transition: "transform .2s" }} />
          </button>
          <div className="flex min-h-[40px] min-w-0 flex-1 items-end">{field(1)}</div>
          <div className="relative mb-px grid h-[38px] w-[38px] shrink-0 place-items-center self-end">
            <AnimatePresence mode="popLayout" initial={false}>
              {slot === "mic" ? (
                <motion.button key="mic" type="button" className="ibtn" aria-label={micLabel} data-testid="mic-btn" data-on={voice.recording} onClick={toggleMic} initial={{ opacity: 0, scale: 0.5, rotate: -40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5, rotate: 40 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>
                  <CIcon name="mic" size={20} />
                </motion.button>
              ) : (
                <motion.button key={slot} type="button" className="send" data-stop={slot === "stop"} data-testid="send-btn" aria-label={slot === "stop" ? "Stop generating" : "Send"} onClick={slot === "stop" ? onStop : submit} initial={{ opacity: 0, scale: 0.5, rotate: 40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5, rotate: -40 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>
                  {slot === "stop" ? <span className="block h-[13px] w-[13px] rounded-[4px] bg-current" /> : <CIcon name="up" size={18} />}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
