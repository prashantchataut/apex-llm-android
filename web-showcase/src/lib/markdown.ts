/** Small, dependency-free block-markdown parser for assistant messages (maths is extracted beforehand, see richtext.ts). */

export type Align = "left" | "center" | "right";
export type Block =
  | { t: "h"; level: 1 | 2 | 3 | 4; text: string }
  | { t: "hr" }
  | { t: "quote"; text: string }
  | { t: "list"; ordered: boolean; start: number; items: { text: string; depth: number }[] }
  | { t: "table"; head: string[]; align: Align[]; rows: string[][] }
  | { t: "math"; index: number }
  | { t: "p"; text: string };

const OPEN = "\uE000";
const CLOSE = "\uE001";
const MATH_LINE = new RegExp(`^${OPEN}B(\\d+)${CLOSE}$`);
const SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const LI = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;

export function splitRow(line: string): string[] {
  let t = line.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function alignOf(cell: string): Align {
  const c = cell.trim();
  if (c.startsWith(":") && c.endsWith(":")) return "center";
  if (c.endsWith(":")) return "right";
  return "left";
}

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: "p", text: para.join("\n") });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      continue;
    }
    const math = MATH_LINE.exec(line.trim());
    if (math) {
      flush();
      out.push({ t: "math", index: Number(math[1]) });
      continue;
    }
    const h = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      out.push({ t: "h", level: h[1].length as 1 | 2 | 3 | 4, text: h[2] });
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      out.push({ t: "hr" });
      continue;
    }
    // table: header row, separator row, then body rows
    if (line.includes("|") && i + 1 < lines.length && SEP.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitRow(line);
      const sep = splitRow(lines[i + 1]);
      if (sep.length >= 2 || head.length >= 2) {
        flush();
        const rows: string[][] = [];
        let j = i + 2;
        while (j < lines.length && lines[j].trim() && lines[j].includes("|")) {
          rows.push(splitRow(lines[j]));
          j++;
        }
        out.push({ t: "table", head, align: head.map((_, k) => alignOf(sep[k] ?? "---")), rows });
        i = j - 1;
        continue;
      }
    }
    if (/^\s{0,3}>/.test(line)) {
      flush();
      const q: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) q.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      i--;
      out.push({ t: "quote", text: q.join("\n") });
      continue;
    }
    const li = LI.exec(line);
    if (li) {
      flush();
      const ordered = /\d/.test(li[2]);
      const items: { text: string; depth: number }[] = [];
      const start = ordered ? parseInt(li[2], 10) : 1;
      while (i < lines.length) {
        const m = LI.exec(lines[i]);
        if (m && /\d/.test(m[2]) === ordered) {
          items.push({ text: m[3], depth: Math.min(2, Math.floor(m[1].replace(/\t/g, "  ").length / 2)) });
        } else if (m) {
          break;
        } else if (lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1].text += `\n${lines[i].trim()}`; // lazy continuation
        } else break;
        i++;
      }
      i--;
      out.push({ t: "list", ordered, start, items });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}
