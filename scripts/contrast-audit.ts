import { LABELS } from "../shared/constants";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const TOKENS = {
  paper: "#FDFCF8",
  paper2: "#F8F6EF",
  coral: "#FFB7B2",
  sage: "#E8EFE8",
  lavender: "#EFEDF4",
  ink: "#2A2833",
  ink2: "#4B4958",
  ink3: "#6E6B7B",
  focus: "#5B4FB0",
};

const PAIRS: Array<{ name: string; fg: string; bg: string; min: number }> = [
  { name: "ink on paper", fg: TOKENS.ink, bg: TOKENS.paper, min: 4.5 },
  { name: "ink-2 on paper", fg: TOKENS.ink2, bg: TOKENS.paper, min: 4.5 },
  { name: "ink-3 on paper", fg: TOKENS.ink3, bg: TOKENS.paper, min: 4.5 },
  { name: "ink on coral", fg: TOKENS.ink, bg: TOKENS.coral, min: 4.5 },
  { name: "ink on sage", fg: TOKENS.ink, bg: TOKENS.sage, min: 4.5 },
  { name: "ink on lavender", fg: TOKENS.ink, bg: TOKENS.lavender, min: 4.5 },
  { name: "ink on paper-2", fg: TOKENS.ink, bg: TOKENS.paper2, min: 4.5 },
  { name: "focus ring on paper", fg: TOKENS.focus, bg: TOKENS.paper, min: 3.0 },
  ...Object.values(LABELS).map((l) => ({
    name: `label ${l.id} on soft`,
    fg: l.color,
    bg: l.soft,
    min: 4.5,
  })),
];

let failed = 0;
for (const p of PAIRS) {
  const ratio = contrast(p.fg, p.bg);
  const ok = ratio >= p.min;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${p.name.padEnd(22)} ${ratio.toFixed(2)}:1 (min ${p.min}:1)`);
}

if (failed > 0) process.exit(1);
