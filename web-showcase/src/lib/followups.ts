/**
 * Contextual follow-up suggestions: 2-3 short, one-line prompts derived from the reply that just finished streaming.
 * Pure and deterministic (no extra network call, no latency, works offline), so they appear the moment streaming ends.
 */
export function followUps(reply: string): string[] {
  const t = reply.trim();
  if (!t) return [];
  const has = (rx: RegExp) => rx.test(t);
  const out: string[] = [];
  const add = (...s: string[]) => s.forEach((x) => out.length < 3 && !out.includes(x) && out.push(x));

  if (has(/```\s*(html|svg)\b|<!doctype html|<html[\s>]/i)) add("Make it responsive", "Add a dark mode", "Polish the design");
  else if (has(/```/)) add("Explain this code", "Add error handling", "Write tests for it");
  if (has(/^\s*\|.+\|\s*$/m)) add("Add another column", "Summarize the table in one line");
  if (has(/\$\$|\\\[|\\begin\{|\$[^$\n]+\$/)) add("Show a worked example", "Explain each step simply");
  if (has(/^\s*(?:[-*]|\d+\.)\s+/m)) add("Expand on the first point", "Make it shorter");
  if (has(/slide|presentation|\.pptx/i)) add("Add speaker notes", "Make it 3 slides shorter");
  add("Explain it simply", "Give me an example", "Make it shorter");
  return out.slice(0, 3);
}
