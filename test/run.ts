/**
 * test/run.ts — unit tests for the deterministic engine, verified against the
 * native `RegExp.exec` oracle, plus the pattern library (every preset must match
 * its samples and reject its non-samples) and the explainer.
 *
 * Run: npm test
 */
import { runRegex } from "../src/lib/engine";
import { explainPattern } from "../src/lib/explain";
import { PATTERN_LIBRARY } from "../src/lib/library";

let pass = 0;
let fail = 0;
const failures: string[] = [];

function ok(cond: boolean, name: string) {
  if (cond) {
    pass++;
  } else {
    fail++;
    failures.push(name);
    console.error(`FAIL  ${name}`);
  }
}
function eq(a: unknown, b: unknown, name: string) {
  ok(JSON.stringify(a) === JSON.stringify(b), `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
}

/** Ground truth: run the native engine directly and collect full-match strings. */
function oracleMatches(pattern: string, flags: string, text: string): string[] {
  const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m[0]);
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}

// ---- 1. Basic match vs oracle ----
{
  const r = runRegex("\\d+", "g", "abc123def45");
  ok(r.ok, "digits: ok");
  if (r.ok) {
    eq(r.matches.map((m) => m.fullMatch), ["123", "45"], "digits: matches");
    eq(r.matches[0].index, 3, "digits: first index");
    eq(r.matches.map((m) => m.fullMatch), oracleMatches("\\d+", "g", "abc123def45"), "digits: vs oracle");
  }
}

// ---- 2. Named + numbered capture groups ----
{
  const r = runRegex("(?<year>\\d{4})-(\\d{2})", "g", "2026-08 and 1999-12");
  ok(r.ok, "groups: ok");
  if (r.ok) {
    eq(r.matches.length, 2, "groups: two matches");
    eq(r.matches[0].groups[0].name, "year", "groups: named group name");
    eq(r.matches[0].groups[0].value, "2026", "groups: named group value");
    eq(r.matches[0].groups[1].value, "08", "groups: numbered group value");
    eq(r.matches[0].groups[1].name, undefined, "groups: unnamed group has no name");
  }
}

// ---- 3. Case-insensitive flag ----
{
  const r = runRegex("hello", "gi", "Hello HELLO hello");
  if (r.ok) eq(r.count, 3, "flag i: three matches");
  const rNo = runRegex("hello", "g", "Hello HELLO hello");
  if (rNo.ok) eq(rNo.count, 1, "no flag i: one match");
}

// ---- 4. Multiline anchors ----
{
  const r = runRegex("^\\d+", "gm", "12\n34\nx56");
  if (r.ok) eq(r.matches.map((m) => m.fullMatch), ["12", "34"], "flag m: line starts");
}

// ---- 5. Invalid pattern -> honest error, no throw ----
{
  const r = runRegex("[", "g", "abc");
  ok(!r.ok, "invalid: not ok");
  if (!r.ok) ok(/Invalid pattern/i.test(r.error), "invalid: honest error message");
}

// ---- 6. Zero-width match must NOT infinite loop ----
{
  const r = runRegex("a*", "g", "aXaa");
  ok(r.ok, "zero-width: ok (did not hang)");
  if (r.ok) {
    // matches: "a" at 0, "" at 1, "aa" at 2, "" at 4  -> at least contains the a-runs
    ok(r.matches.some((m) => m.fullMatch === "aa"), "zero-width: found 'aa' run");
    ok(r.count < 100, "zero-width: bounded match count");
  }
}

// ---- 7. Zero matches -> honest empty, not error ----
{
  const r = runRegex("zzz", "g", "abc");
  ok(r.ok, "no-match: ok");
  if (r.ok) eq(r.count, 0, "no-match: zero count");
}

// ---- 8. Empty pattern -> honest error ----
{
  const r = runRegex("", "g", "abc");
  ok(!r.ok, "empty pattern: not ok");
}

// ---- 9. Unknown / duplicate flags -> honest error ----
{
  ok(!runRegex("a", "z", "a").ok, "bad flag: rejected");
  ok(!runRegex("a", "gg", "a").ok, "dup flag: rejected");
}

// ---- 10. Catastrophic input length guard ----
{
  const big = "a".repeat(60_000);
  const r = runRegex("a+", "g", big);
  ok(!r.ok, "length guard: rejects oversized input");
}

// ---- 11. Group positions ----
{
  const r = runRegex("(\\w+)@(\\w+)", "g", "aji@mail");
  if (r.ok) {
    eq(r.matches[0].groups[0].value, "aji", "pos: group1 value");
    eq(r.matches[0].groups[0].start, 0, "pos: group1 start");
    eq(r.matches[0].groups[1].value, "mail", "pos: group2 value");
    eq(r.matches[0].groups[1].start, 4, "pos: group2 start");
  }
}

// ---- 12. Pattern library: every preset matches samples & rejects non-matches ----
for (const preset of PATTERN_LIBRARY) {
  for (const good of preset.sampleMatch) {
    const r = runRegex(preset.pattern, preset.flags || "g", good);
    ok(r.ok && r.count > 0, `library[${preset.id}]: matches "${good}"`);
  }
  for (const bad of preset.sampleNonMatch) {
    const r = runRegex(preset.pattern, preset.flags || "g", bad);
    ok(r.ok && r.count === 0, `library[${preset.id}]: rejects "${bad}"`);
  }
}

// ---- 13. Explain covers common constructs ----
{
  const t = explainPattern("\\d+");
  eq(t[0].token, "\\d", "explain: \\d token");
  ok(/digit/i.test(t[0].meaning), "explain: \\d meaning");
  ok(t.some((x) => /one or more/i.test(x.meaning)), "explain: + meaning");

  const named = explainPattern("(?<year>\\d{4})");
  ok(named.some((x) => /named capture group "year"/i.test(x.meaning)), "explain: named group");
  ok(named.some((x) => /exactly 4 times/i.test(x.meaning)), "explain: {4} quantifier");

  const cls = explainPattern("[A-Z]+");
  ok(cls.some((x) => /character in set/i.test(x.meaning)), "explain: char class");

  const anchors = explainPattern("^ab$");
  ok(anchors.some((x) => /start of string/i.test(x.meaning)), "explain: ^ anchor");
  ok(anchors.some((x) => /end of string/i.test(x.meaning)), "explain: $ anchor");

  const alt = explainPattern("cat|dog");
  ok(alt.some((x) => /alternation/i.test(x.meaning)), "explain: alternation");
}

// ---- 14. Explain is honest about empty ----
eq(explainPattern("").length, 0, "explain: empty -> no tokens");

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) {
  console.error("Failing tests:\n  " + failures.join("\n  "));
  process.exit(1);
}
