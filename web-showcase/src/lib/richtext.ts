/** Assistant-message parsing: text / inline math / block math / clarifying-choice blocks. */

export interface ChoiceOption {
  label: string;
  hint?: string;
}

export type Seg =
  | { kind: "text"; value: string }
  | { kind: "inline"; value: string }
  | { kind: "block"; value: string }
  | { kind: "choices"; question: string; options: ChoiceOption[]; multi: boolean };

/** `[[choices]]` is canonical; `[[mcq]]` is accepted so older transcripts and models trained on it still render. */
const TAGS: [string, string][] = [
  ["[[choices]]", "[[/choices]]"],
  ["[[mcq]]", "[[/mcq]]"],
];

function nextBlock(text: string, from = 0): { open: number; close: number; tagOpen: string; tagClose: string } | null {
  let best: { open: number; close: number; tagOpen: string; tagClose: string } | null = null;
  for (const [o, c] of TAGS) {
    const open = text.indexOf(o, from);
    if (open === -1) continue;
    const close = text.indexOf(c, open);
    if (!best || open < best.open) best = { open, close, tagOpen: o, tagClose: c };
  }
  return best;
}

/** LaTeX environments that are rendered as display math even without $$ … $$ around them. */
const ENV = String.raw`equation\*?|align\*?|aligned|gather\*?|multline\*?|eqnarray\*?|split|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|smallmatrix|cases|array`;

/**
 * Every delimiter an LLM uses for maths. Matched BEFORE any markdown handling so backslashes and underscores survive.
 *  1 `code span` (left untouched)   2 $$…$$   3 \[…\]   4 \begin{env}…\end{env} (env = 5)   6 \(…\)   7 $…$ (never "$5 and $10")
 */
export const MATH_RE = new RegExp(
  String.raw`(` + "`[^`\\n]*`" + String.raw`)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|(\\begin\{(${ENV})\}[\s\S]*?\\end\{\5\})|\\\(([\s\S]+?)\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$`,
  "g",
);

export interface MathItem {
  src: string;
  display: boolean;
}
const OPEN = "\uE000";
const CLOSE = "\uE001";
export const PLACEHOLDER = new RegExp(`${OPEN}([BI])(\\d+)${CLOSE}`);
export const PLACEHOLDER_G = new RegExp(`(${OPEN}[BI]\\d+${CLOSE})`, "g");

/** Replaces maths with private-use placeholders (display maths gets its own paragraph) and returns the extracted expressions. */
export function extractMath(src: string): { text: string; maths: MathItem[] } {
  const maths: MathItem[] = [];
  const text = src.replace(MATH_RE, (all, code: string | undefined, dd?: string, br?: string, env?: string, _e?: string, par?: string, dollar?: string) => {
    if (code !== undefined) return all;
    if (dd !== undefined || br !== undefined || env !== undefined) {
      maths.push({ src: (dd ?? br ?? env ?? "").trim(), display: true });
      return `\n\n${OPEN}B${maths.length - 1}${CLOSE}\n\n`;
    }
    maths.push({ src: (par ?? dollar ?? "").trim(), display: false });
    return `${OPEN}I${maths.length - 1}${CLOSE}`;
  });
  return { text, maths };
}

/** While streaming, never expose half-open maths or an unfinished choices block — prevents flicker. */
export function safePrefix(text: string): string {
  let t = text;
  for (const [o, c] of TAGS) {
    const open = t.lastIndexOf(o);
    if (open !== -1 && t.indexOf(c, open) === -1) t = t.slice(0, open);
  }
  const cut = (open: string, close: string) => {
    const a = t.lastIndexOf(open);
    if (a !== -1 && t.indexOf(close, a + open.length) === -1) t = t.slice(0, a);
  };
  cut("\\[", "\\]");
  cut("\\(", "\\)");
  const begins = [...t.matchAll(/\\begin\{/g)].length;
  const ends = [...t.matchAll(/\\end\{/g)].length;
  if (begins > ends) t = t.slice(0, t.lastIndexOf("\\begin{"));
  const dollars: number[] = [];
  for (let i = 0; i < t.length; i++) if (t[i] === "$" && t[i - 1] !== "\\") dollars.push(i);
  if (dollars.length % 2 === 1) t = t.slice(0, dollars[dollars.length - 1]);
  return t;
}

function splitMath(src: string): Seg[] {
  const out: Seg[] = [];
  const re = new RegExp(MATH_RE.source, "g");
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1] !== undefined) continue; // code span
    if (m.index > last) out.push({ kind: "text", value: src.slice(last, m.index) });
    if (m[2] !== undefined || m[3] !== undefined || m[4] !== undefined) out.push({ kind: "block", value: (m[2] ?? m[3] ?? m[4]).trim() });
    else out.push({ kind: "inline", value: (m[6] ?? m[7]).trim() });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ kind: "text", value: src.slice(last) });
  return out;
}

function normaliseOptions(raw: unknown): ChoiceOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((o): ChoiceOption | null => {
      if (typeof o === "string") return { label: o };
      if (o && typeof o === "object" && typeof (o as ChoiceOption).label === "string") {
        const x = o as ChoiceOption;
        return { label: x.label, hint: typeof x.hint === "string" ? x.hint : undefined };
      }
      return null;
    })
    .filter((o): o is ChoiceOption => o !== null)
    .slice(0, 6);
}

/** Text and clarifying-choice blocks only; maths and markdown are handled later, by the block renderer. */
export function parseChoices(text: string): Seg[] {
  const out: Seg[] = [];
  let rest = text;
  for (;;) {
    const b = nextBlock(rest);
    if (!b || b.close === -1) break;
    if (b.open > 0) out.push({ kind: "text", value: rest.slice(0, b.open) });
    const raw = rest.slice(b.open + b.tagOpen.length, b.close);
    try {
      const j = JSON.parse(raw) as { question?: string; options?: unknown; multi?: boolean };
      const options = normaliseOptions(j.options);
      if (options.length >= 2) out.push({ kind: "choices", question: j.question ?? "Which do you mean?", options, multi: j.multi === true });
    } catch {
      /* malformed block: drop silently */
    }
    rest = rest.slice(b.close + b.tagClose.length);
  }
  if (rest) out.push({ kind: "text", value: rest });
  return out;
}

export function parseAssistant(text: string): Seg[] {
  const out: Seg[] = [];
  let rest = text;
  for (;;) {
    const b = nextBlock(rest);
    if (!b || b.close === -1) break;
    out.push(...splitMath(rest.slice(0, b.open)));
    const raw = rest.slice(b.open + b.tagOpen.length, b.close);
    try {
      const j = JSON.parse(raw) as { question?: string; options?: unknown; multi?: boolean };
      const options = normaliseOptions(j.options);
      if (options.length >= 2) out.push({ kind: "choices", question: j.question ?? "Which do you mean?", options, multi: j.multi === true });
    } catch {
      /* malformed block: drop silently (grammar-constrained generation prevents this on-device) */
    }
    rest = rest.slice(b.close + b.tagClose.length);
  }
  out.push(...splitMath(rest));
  return out;
}
