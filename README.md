# RegexLab — Build · Test · Explain regex

Built to demonstrate **text-processing / data-extraction** work for freelance
clients. Paste a regex, toggle flags, and watch the native `RegExp` engine
highlight every match in a sample text — with a capture-group table, a
token-by-token explainer, a tested pattern library, and an optional AI box that
turns plain language into a pattern.

**Tech:** Next.js 14 (App Router) · TypeScript · Tailwind · Zod · OpenAI-compatible AI (optional).
**Live demo:** _[Vercel link placeholder — deploys with zero required env]_

---

## What it does

- **Live match highlight.** Type a pattern + flags (`g i m s u`) → every match is
  colour-highlighted in the sample text, one colour per match.
- **Capture-group table.** For each match: full match, every numbered/named group,
  its value and start–end position.
- **Explain panel.** Token-by-token breakdown of the pattern (`\d+` → "any digit,
  one or more times", `(?<year>\d{4})` → "named capture group", etc.). Hand-written
  taxonomy — honest "unrecognised token" for anything it doesn't cover.
- **Pattern library.** Tested presets: email, URL, IPv4, Indonesian phone
  (`08xx` / `+62`), ISO & DD/MM/YYYY dates, Rupiah amounts, NPWP, slug, hex color.
- **AI: describe → pattern (optional).** Type "cocokkan semua tanggal format
  DD/MM/YYYY" → the model proposes a pattern → **the engine runs it and decides the
  matches.** The model never reports matches itself.

## Who it's for

Upwork / freelance clients posting **data cleaning, web-scraping regex, "extract
fields from logs/text", input validation, parse unstructured data**. Buyers:
data analysts, ops, scrapers, and devs who'd rather not hand-write regex. Fits
Data Extraction / Web Scraping / Full-Stack / Scripting & Automation categories.

## How to use

```bash
npm install
npm run build && npm start     # http://localhost:3000
# or: npm run dev
```

The whole tool works **with no environment variables** — all matching is the
native `RegExp` engine, client-side.

To enable the optional AI "describe → pattern" box, set an OpenAI-compatible key:

```bash
cp .env.example .env.local
# then set OPENAI_API_KEY (and OPENAI_BASE_URL for a local/self-hosted endpoint)
```

Works with OpenAI cloud or any OpenAI-compatible server (Ollama, vLLM, LiteLLM,
9router). Verified locally against a llama-3.3-70b endpoint.

## 20-second demo

1. Open the deployed link — sample log text + email pattern are already loaded,
   matches lit up in colour, capture-group table filled.
2. Click **IPv4** or **No. HP Indonesia** in the library → pattern and matches
   swap instantly.
3. Read the **Explain** panel — the pattern is broken down token by token.
4. (If AI key set) type "match all Rupiah amounts" → model suggests a pattern →
   the engine executes it and the matches light up.

## Architecture

```
pattern + flags + text ─▶ runRegex()  ──▶ matches + capture groups ─▶ highlight + table
                          (native RegExp = the oracle)

pattern                ─▶ explainPattern() ─▶ token table (hand-written taxonomy)

description (NL)        ─▶ LLM (optional) ─▶ candidate pattern STRING
                                              └─▶ runRegex() executes it ─▶ real matches
```

The LLM only ever produces a pattern *string*. Every match count and highlight
comes from `runRegex` (a thin, hardened wrapper over native `RegExp`).

## Suggested price

- **$150–$400** — build a custom validator/extractor for one data format.
- **$400–$1,000** — parse/clean a real dataset or log source, multiple fields.
- **Ongoing micro-gigs** — "add a pattern for invoice/NPWP/plate numbers",
  "regex for a new date format", "validate our form inputs". Text-extraction
  clients almost always come back with the next field.

## Honest limitations

- **Stateless by design.** No database, no accounts, nothing stored. "Pro" would
  add: save a pattern library, team share, export as a JS/Python function,
  batch-test hundreds of strings, generate test strings (`randexp`), an embeddable
  API endpoint, and more Indonesia-specific pattern types.
- **All matching is the `RegExp` engine, not AI.** The AI box only *suggests* a
  pattern; if the model returns an invalid pattern, the engine says so honestly.
- **Explain taxonomy is a manual table**, not AI — it covers common constructs
  and honestly flags anything it doesn't recognise.
- **Safety guards:** input is capped (50k chars) and match count is capped to
  prevent catastrophic backtracking / zero-width infinite loops from hanging the
  UI. Very large inputs are rejected with an honest message rather than freezing.

## Tests

- `npm test` — 90 assertions. The engine is verified **against `RegExp.exec`
  directly** (matches, named/numbered groups, flags, invalid patterns → honest
  error, zero-width no-infinite-loop, length guard, group positions). Every
  library preset must match its samples and reject its non-matches. The explainer
  is checked on common constructs.
- `./e2e.sh` — runtime check of the `/api/suggest` route on a running server:
  health, invalid-body 400, and (with a key) the AI path where **the engine's
  match count** is returned — proving the model never fabricates matches. Without
  a key the route honestly returns 503 and all matching still works client-side.
