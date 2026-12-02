"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { extractMath, parseAssistant, parseChoices, safePrefix, type MathItem, type Seg } from "@/lib/richtext";
import { parseBlocks, type Align, type Block } from "@/lib/markdown";
import { artifactKind, splitFences } from "@/lib/artifacts";
import { LivePreviewCard } from "@/components/chat/LivePreviewViewer";
import { PptxCard } from "@/components/chat/PptxCard";
import { looksLikeDeck } from "@/services/pptxGenerator";
import { ChoiceCards } from "./ChoiceCards";
import { CodeBlock, type Artifact } from "./Artifacts";

function tex(src: string, display: boolean): string {
  return katex.renderToString(src, { displayMode: display, throwOnError: false, output: "html", strict: "ignore" });
}

export function Math({ src, display = false, box = false }: { src: string; display?: boolean; box?: boolean }) {
  const html = useMemo(() => tex(src, display), [src, display]);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(src).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };
  if (display && box) return <span className="math-inline" dangerouslySetInnerHTML={{ __html: html }} />;
  return display ? (
    <div className="math-block relative" data-testid="math-block">
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <button type="button" onClick={copy} aria-label="Copy LaTeX" data-testid="copy-latex" className="mt-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-[11.5px] font-medium text-[rgb(var(--ink-rgb)/var(--ink-2-a,0.8))] active:scale-95">
        {copied ? "Copied" : "Copy LaTeX"}
      </button>
    </div>
  ) : (
    <span className="math-inline" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const INLINE_RE = new RegExp(
  `(${"\uE000"}[BI]\\d+${"\uE001"}|\\*\\*[^*\\n]+\\*\\*|~~[^~\\n]+~~|\`[^\`\\n]+\`|\\*[^*\\s\\n][^*\\n]*?\\*|\\[[^\\]\\n]+\\]\\((?:https?://|mailto:)[^)\\s]+\\)|\\[Source:[^\\]\\n]+\\])`,
  "g",
);

/** Inline markdown: **bold**, *italic*, ~~strike~~, `code`, [links](https://…), [Source: …] chips, and KaTeX placeholders. */
function Inline({ text, maths = [] }: { text: string; maths?: MathItem[] }) {
  const parts = text.split(INLINE_RE);
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        const ph = /^\uE000([BI])(\d+)\uE001$/.exec(p);
        if (ph) {
          const m = maths[Number(ph[2])];
          return m ? <Math key={i} src={m.src} display={m.display} box /> : null;
        }
        if (/^\[Source:/i.test(p))
          return (
            <button key={i} type="button" data-cite={p} onClick={() => window.dispatchEvent(new CustomEvent("apex:cite", { detail: p }))} className="cite-chip" title="Open the source excerpt">
              {p.replace(/^\[Source:\s*/i, "").replace(/\]$/, "")}
            </button>
          );
        if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i} className="font-semibold text-[rgb(var(--ink-rgb))]"><Inline text={p.slice(2, -2)} maths={maths} /></strong>;
        if (p.startsWith("~~") && p.endsWith("~~") && p.length > 4) return <del key={i}><Inline text={p.slice(2, -2)} maths={maths} /></del>;
        if (p.startsWith("`") && p.endsWith("`") && p.length > 2) return <code key={i} className="md-code">{p.slice(1, -1)}</code>;
        if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}><Inline text={p.slice(1, -1)} maths={maths} /></em>;
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p);
        if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener">{link[1]}</a>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

const ALIGN: Record<Align, string> = { left: "text-left", center: "text-center", right: "text-right" };

/** A real HTML table: scrolls sideways on phones, zebra-free, hairline dividers, inline formatting and KaTeX inside cells. */
function MdTable({ b, maths }: { b: Extract<Block, { t: "table" }>; maths: MathItem[] }) {
  const cols = b.head.length;
  return (
    <div className="my-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800" data-testid="md-table">
      <table className="md-table w-full min-w-max border-collapse text-sm">
        <thead className="bg-zinc-100/80 text-left text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-300">
          <tr>
            {b.head.map((h, i) => (
              <th key={i} scope="col" className={`px-3.5 py-2.5 font-semibold ${ALIGN[b.align[i] ?? "left"]}`}>
                <Inline text={h} maths={maths} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
          {b.rows.map((r, ri) => (
            <tr key={ri}>
              {Array.from({ length: cols }, (_, ci) => (
                <td key={ci} className={`px-3.5 py-2.5 align-top text-sm text-zinc-800 dark:text-zinc-200 ${ALIGN[b.align[ci] ?? "left"]}`}>
                  <Inline text={r[ci] ?? ""} maths={maths} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Blocks({ blocks, maths }: { blocks: Block[]; maths: MathItem[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": {
            const H = (`h${b.level}`) as "h1" | "h2" | "h3" | "h4";
            return <H key={i}><Inline text={b.text} maths={maths} /></H>;
          }
          case "hr":
            return <hr key={i} />;
          case "math":
            return maths[b.index] ? <Math key={i} src={maths[b.index].src} display /> : null;
          case "quote":
            return <blockquote key={i}><Blocks blocks={parseBlocks(b.text)} maths={maths} /></blockquote>;
          case "table":
            return <MdTable key={i} b={b} maths={maths} />;
          case "list": {
            const L = b.ordered ? "ol" : "ul";
            return (
              <L key={i} start={b.ordered && b.start !== 1 ? b.start : undefined}>
                {b.items.map((it, k) => (
                  <li key={k} className="whitespace-pre-line" style={it.depth ? { marginLeft: `${it.depth * 1.1}em` } : undefined}>
                    <Inline text={it.text} maths={maths} />
                  </li>
                ))}
              </L>
            );
          }
          default:
            return <p key={i} className="whitespace-pre-line"><Inline text={b.text} maths={maths} /></p>;
        }
      })}
    </>
  );
}

/** Markdown + KaTeX for one stretch of text. Maths is lifted out first so `\frac`, `_` and `*` inside it are never mangled. */
export function Markdown({ text }: { text: string }) {
  const { blocks, maths } = useMemo(() => {
    const x = extractMath(text);
    return { blocks: parseBlocks(x.text), maths: x.maths };
  }, [text]);
  return <Blocks blocks={blocks} maths={maths} />;
}

/** Text with `$inline$` math — also used for choice labels and hints. */
export function RichInline({ text }: { text: string }) {
  const segs = parseAssistant(text);
  return (
    <>
      {segs.map((s, i) =>
        s.kind === "text" ? <Inline key={i} text={s.value} /> : s.kind === "inline" || s.kind === "block" ? <Math key={i} src={s.value} /> : null,
      )}
    </>
  );
}

function AssistantProse({ text, streaming, onChoice }: { text: string; streaming: boolean; onChoice?: (answer: string) => void }) {
  const segs: Seg[] = useMemo(() => parseChoices(streaming ? safePrefix(text) : text), [text, streaming]);
  return (
    <div className="md space-y-3 text-[15px] leading-[1.65] text-ink-2" data-testid="assistant-prose">
      {segs.map((s, i) =>
        s.kind === "text" ? <Markdown key={i} text={s.value} /> : s.kind === "choices" ? <ChoiceCards key={i} question={s.question} options={s.options} multi={s.multi} onAnswer={onChoice} /> : null,
      )}
    </div>
  );
}

/** Assistant message: prose with KaTeX + choice cards, and ``` fenced code blocks (with live-artifact pills). */
export function AssistantBody({ text, streaming, onChoice, onOpenArtifact }: { text: string; streaming: boolean; onChoice?: (answer: string) => void; onOpenArtifact?: (a: Artifact) => void }) {
  const parts = useMemo(() => splitFences(text), [text]);
  if (!text.includes("```")) return <AssistantProse text={text} streaming={streaming} onChoice={onChoice} />;
  return (
    <div className="space-y-3">
      {parts.map((p, i) =>
        p.kind === "md" ? (
          p.value.trim() ? <AssistantProse key={i} text={p.value} streaming={streaming && i === parts.length - 1} onChoice={onChoice} /> : null
        ) : onOpenArtifact && (p.closed || !streaming) && !(streaming && i === parts.length - 1) && artifactKind(p.lang, p.code) ? (
          <div key={i} className="space-y-2.5">
            <LivePreviewCard artifact={{ kind: artifactKind(p.lang, p.code)!, lang: p.lang, code: p.code }} onOpen={onOpenArtifact} />
            {artifactKind(p.lang, p.code) === "html" && looksLikeDeck(p.code) && <PptxCard code={p.code} />}
          </div>
        ) : (
          <CodeBlock key={i} lang={p.lang} code={p.code} closed={p.closed && !(streaming && i === parts.length - 1)} onOpen={onOpenArtifact} />
        ),
      )}
    </div>
  );
}
