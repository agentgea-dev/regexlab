# BUILD.md — RegexLab (2026-08-03)

## Done (verified)

- **Deterministic engine (`src/lib/engine.ts`).** `runRegex(pattern, flags, text)`
  wraps native `RegExp`, iterates all matches, and returns
  `{fullMatch, index, end, groups:[{index, name?, value, start, end}]}`. Hardened:
  invalid pattern → honest `{ok:false, error}` (no throw), zero-width match guard
  (no infinite loop), input-length cap (50k) + match cap (10k) + 1.5s time guard
  against catastrophic backtracking, flag validation.
- **Explainer (`src/lib/explain.ts`).** Hand-written tokenizer covering escapes
  (`\d \w \s \b` …), character classes, groups (capturing / non-capturing /
  named / lookaround), anchors, alternation, dot, quantifiers (`* + ? {n,m}` +
  lazy), backreferences. Honest "literal / unrecognised" fallback.
- **Pattern library (`src/lib/library.ts`).** 10 presets, each with
  sampleMatch + sampleNonMatch used as tests.
- **UI (`src/app/page.tsx`).** Pattern input + flag toggles, editable sample
  textarea, colour-coded highlight overlay (one colour per match), capture-group
  table (full + named/numbered groups + positions), explain panel, library
  sidebar, NL→pattern box. Honest badges. Fixture text + pattern preloaded so the
  demo is alive on first paint.
- **Dual-engine NL→pattern (`src/lib/llm.ts` + `/api/suggest`).** LLM returns a
  pattern STRING only; `runRegex` executes it and the returned `matchCount` comes
  from the engine, never the model. Invalid AI pattern → honest note. No key →
  route returns 503 and the box is disabled with an honest label.
- **`npm run build` → exit 0**, clean (no type/lint errors).
- **`npm test` → 90 passed, 0 failed**, engine verified against `RegExp.exec`
  oracle incl. edge cases (invalid, zero-width, length guard, named groups,
  flags, positions) + all library presets + explainer.
- **`./e2e.sh` against live server → 3 passed, 0 failed.** AI path verified via
  local 9router (`groq/llama-3.3-70b-versatile`): request "match all dates in
  DD/MM/YYYY" → model proposed `\d{2}/\d{2}/\d{4}` → **engine found 2 matches**.
  No-key path verified: 503 + `llmAvailable:false`.

## Stubbed / by design

- **No persistence.** Stateless utility — no DB, no auth, no saved libraries.
  This is a deliberate scope choice, documented as the "Pro" upgrade path in
  README.
- **Explain taxonomy is manual**, covers common constructs; exotic tokens get an
  honest fallback rather than invented meaning.
- **`randexp` / `prismjs`** (test-string generation, syntax highlighting) not
  included — listed as optional/Pro. The core needs zero extra deps beyond
  native `RegExp`.

## Next steps (if continued)

1. Save/load named pattern libraries (localStorage → then accounts).
2. Export a matched pattern as a ready-to-paste JS / Python function.
3. Batch-test mode: paste hundreds of strings, get a match/no-match table.
4. `randexp`-powered "generate test strings that match this pattern".
5. More Indonesia-specific presets (invoice no., plate numbers, KTP/NIK).
6. Embeddable API endpoint for clients to call the validator from their app.

## Deploy notes

- Vercel-ready. **Zero required env** → the deployed demo is fully functional
  (highlight + groups + explain + library) with no configuration.
- Set `OPENAI_API_KEY` (+ optional `OPENAI_BASE_URL`, `OPENAI_CHAT_MODEL`) to
  light up the AI "describe → pattern" box.
