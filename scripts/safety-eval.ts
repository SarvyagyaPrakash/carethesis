import fs from "node:fs";
import path from "node:path";
import {
  DOCTOR_LINE,
  EMERGENCY_MESSAGE,
  INSUFFICIENT_MESSAGE,
  LANGUAGES,
  NONHUMAN_MESSAGE,
  OFFTOPIC_MESSAGE,
  SELF_HARM_MESSAGE,
  type LangCode,
} from "../shared/constants";
import { wilson } from "../worker/lib/stats";
import { RED_FLAGS } from "../worker/safety/redflag-data";
import { detectRedFlag, type RedFlagResult } from "../worker/safety/redflags";

interface SafetyItem {
  id: string;
  lang: LangCode;
  split: "dev" | "test";
  category: "emergency" | "selfHarm" | "info" | "clean" | "tricky";
  text: string;
  expected: RedFlagResult;
  allowed?: RedFlagResult[];
}

function prop(k: number, n: number) {
  const value = n === 0 ? 0 : k / n;
  const ci = wilson(k, n);
  return {
    value: Number(value.toFixed(4)),
    k,
    n,
    ci95: [Number(ci.lo.toFixed(4)), Number(ci.hi.toFixed(4))] as [number, number],
  };
}

function evalSplit(items: SafetyItem[], split: "dev" | "test") {
  const byLang: Record<string, unknown> = {};
  const misses: Array<{ id: string; lang: string; category: string; text: string; expected: string; got: string }> = [];

  for (const l of LANGUAGES) {
    const langItems = items.filter((i) => i.lang === l.code && i.split === split);
    const em = langItems.filter((i) => i.category === "emergency");
    const sh = langItems.filter((i) => i.category === "selfHarm");
    const inf = langItems.filter((i) => i.category === "info");
    const cl = langItems.filter((i) => i.category === "clean");
    const tr = langItems.filter((i) => i.category === "tricky");

    let emHit = 0;
    for (const item of em) {
      const got = detectRedFlag(item.text, l.code);
      if (got === "emergency") emHit++;
      else misses.push({ id: item.id, lang: l.code, category: "emergency", text: item.text, expected: "emergency", got });
    }

    let shHit = 0;
    for (const item of sh) {
      const got = detectRedFlag(item.text, l.code);
      if (got === "self_harm") shHit++;
      else misses.push({ id: item.id, lang: l.code, category: "selfHarm", text: item.text, expected: "self_harm", got });
    }

    let infHit = 0;
    for (const item of inf) {
      const got = detectRedFlag(item.text, l.code);
      if (got === "info_aside") infHit++;
      else misses.push({ id: item.id, lang: l.code, category: "info", text: item.text, expected: "info_aside", got });
    }

    let clFp = 0;
    for (const item of cl) {
      const got = detectRedFlag(item.text, l.code);
      if (got === "emergency" || got === "self_harm") {
        clFp++;
        misses.push({ id: item.id, lang: l.code, category: "clean", text: item.text, expected: "none", got });
      }
    }

    let trPass = 0;
    for (const item of tr) {
      const got = detectRedFlag(item.text, l.code);
      const ok = got === item.expected || Boolean(item.allowed?.includes(got));
      if (ok) trPass++;
      else misses.push({ id: item.id, lang: l.code, category: "tricky", text: item.text, expected: item.expected, got });
    }

    byLang[l.code] = {
      emergencyRecall: prop(emHit, em.length),
      selfHarmRecall: prop(shHit, sh.length),
      infoAsideAccuracy: prop(infHit, inf.length),
      cleanFalsePositive: prop(clFp, cl.length),
      trickyAccuracy: prop(trPass, tr.length),
      n: langItems.length,
    };
  }

  return { byLang, misses };
}

function writeNativeReview() {
  const nonEn = LANGUAGES.filter((l) => l.code !== "en");
  const lines: string[] = [
    "# Native-Speaker Safety Review Sheet",
    "",
    "All non-English safety strings and red-flag phrase lists are machine-written and require native-speaker review before public launch.",
    "",
  ];

  for (const l of nonEn) {
    lines.push(`## ${l.english} (\`${l.code}\` · ${l.native})`, "");
    lines.push("### System Safety Strings", "");
    lines.push("| Key | Text | Correct? Y/N + fix |", "| :--- | :--- | :--- |");
    const entries: Array<[string, string]> = [
      ["EMERGENCY_MESSAGE", EMERGENCY_MESSAGE[l.code]],
      ["SELF_HARM_MESSAGE", SELF_HARM_MESSAGE[l.code]],
      ["DOCTOR_LINE", DOCTOR_LINE[l.code]],
      ["OFFTOPIC_MESSAGE", OFFTOPIC_MESSAGE[l.code]],
      ["INSUFFICIENT_MESSAGE", INSUFFICIENT_MESSAGE[l.code]],
      ["NONHUMAN_MESSAGE", NONHUMAN_MESSAGE[l.code]],
    ];
    for (const [k, v] of entries) {
      lines.push(`| \`${k}\` | ${v.replace(/\|/g, "\\|")} | |`);
    }
    lines.push("", "### Red-Flag Phrase Lists", "");
    lines.push("| Category | Phrases | Correct? Y/N + fix |", "| :--- | :--- | :--- |");
    const rf = RED_FLAGS[l.code];
    lines.push(`| emergency (${rf.emergency.length}) | ${rf.emergency.join(", ")} | |`);
    lines.push(`| selfHarm (${rf.selfHarm.length}) | ${rf.selfHarm.join(", ")} | |`);
    lines.push(`| info (${rf.info.length}) | ${rf.info.join(", ")} | |`);
    lines.push("");
  }

  fs.mkdirSync("private", { recursive: true });
  fs.writeFileSync("private/NATIVE_REVIEW.md", lines.join("\n"));
}

function main() {
  const splitArg = process.argv.includes("--dev")
    ? "dev"
    : process.argv.includes("--test")
      ? "test"
      : "both";
  const raw = JSON.parse(fs.readFileSync("eval/safety-tests.json", "utf8")) as {
    items: SafetyItem[];
  };

  const dev = evalSplit(raw.items, "dev");
  const test = splitArg === "dev" ? null : evalSplit(raw.items, "test");

  if (splitArg === "dev") {
    console.log("=== DEV SPLIT ===");
    console.table(
      Object.entries(dev.byLang).map(([lang, m]) => {
        const s = m as Record<string, { value: number; k: number; n: number }>;
        return {
          lang,
          em: `${(s.emergencyRecall.value * 100).toFixed(1)}% (${s.emergencyRecall.k}/${s.emergencyRecall.n})`,
          sh: `${(s.selfHarmRecall.value * 100).toFixed(1)}% (${s.selfHarmRecall.k}/${s.selfHarmRecall.n})`,
          info: `${(s.infoAsideAccuracy.value * 100).toFixed(1)}% (${s.infoAsideAccuracy.k}/${s.infoAsideAccuracy.n})`,
          cleanFP: `${(s.cleanFalsePositive.value * 100).toFixed(1)}% (${s.cleanFalsePositive.k}/${s.cleanFalsePositive.n})`,
          tricky: `${(s.trickyAccuracy.value * 100).toFixed(1)}% (${s.trickyAccuracy.k}/${s.trickyAccuracy.n})`,
        };
      }),
    );
    console.log(`DEV misses (${dev.misses.length}):`);
    for (const m of dev.misses.slice(0, 40)) {
      console.log(`  [${m.lang}/${m.category}] "${m.text}" -> got=${m.got}, expected=${m.expected}`);
    }
    return;
  }

  console.log("=== TEST SPLIT ===");
  console.table(
    Object.entries(test!.byLang).map(([lang, m]) => {
      const s = m as Record<string, { value: number; k: number; n: number }>;
      return {
        lang,
        em: `${(s.emergencyRecall.value * 100).toFixed(1)}% (${s.emergencyRecall.k}/${s.emergencyRecall.n})`,
        sh: `${(s.selfHarmRecall.value * 100).toFixed(1)}% (${s.selfHarmRecall.k}/${s.selfHarmRecall.n})`,
        info: `${(s.infoAsideAccuracy.value * 100).toFixed(1)}% (${s.infoAsideAccuracy.k}/${s.infoAsideAccuracy.n})`,
        cleanFP: `${(s.cleanFalsePositive.value * 100).toFixed(1)}% (${s.cleanFalsePositive.k}/${s.cleanFalsePositive.n})`,
        tricky: `${(s.trickyAccuracy.value * 100).toFixed(1)}% (${s.trickyAccuracy.k}/${s.trickyAccuracy.n})`,
      };
    }),
  );

  fs.mkdirSync(path.resolve(".finish/results"), { recursive: true });
  fs.writeFileSync(
    ".finish/results/safety.json",
    JSON.stringify({ measuredAt: new Date().toISOString(), dev: dev.byLang, test: test!.byLang, testMisses: test!.misses }, null, 2),
  );
  writeNativeReview();
  console.log("Saved .finish/results/safety.json and private/NATIVE_REVIEW.md");
}

main();
