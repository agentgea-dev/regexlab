"use client";

import { useMemo, useState, useEffect } from "react";
import { runRegex, type RegexMatch } from "@/lib/engine";
import { explainPattern } from "@/lib/explain";
import { PATTERN_LIBRARY } from "@/lib/library";
import { SAMPLE_TEXT, DEFAULT_PATTERN, DEFAULT_FLAGS } from "@/lib/fixtures";

const FLAGS = [
  { f: "g", label: "global" },
  { f: "i", label: "ignore case" },
  { f: "m", label: "multiline" },
  { f: "s", label: "dotall" },
  { f: "u", label: "unicode" },
];

const HIGHLIGHT_COLORS = [
  "bg-amber-200",
  "bg-emerald-200",
  "bg-sky-200",
  "bg-violet-200",
  "bg-rose-200",
  "bg-lime-200",
];

interface Segment {
  text: string;
  matchIdx: number | null;
}

/** Build highlight segments from the text and match ranges (deterministic). */
function buildSegments(text: string, matches: RegexMatch[]): Segment[] {
  if (matches.length === 0) return [{ text, matchIdx: null }];
  const segs: Segment[] = [];
  let cursor = 0;
  matches.forEach((m, i) => {
    if (m.index > cursor) segs.push({ text: text.slice(cursor, m.index), matchIdx: null });
    segs.push({ text: text.slice(m.index, m.end), matchIdx: i });
    cursor = m.end;
  });
  if (cursor < text.length) segs.push({ text: text.slice(cursor), matchIdx: null });
  return segs;
}

export default function Home() {
  const [pattern, setPattern] = useState(DEFAULT_PATTERN);
  const [flags, setFlags] = useState(DEFAULT_FLAGS);
  const [text, setText] = useState(SAMPLE_TEXT);

  const [nlDesc, setNlDesc] = useState("");
  const [nlBusy, setNlBusy] = useState(false);
  const [nlNote, setNlNote] = useState<string | null>(null);
  const [llmAvailable, setLlmAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/suggest")
      .then((r) => r.json())
      .then((d) => setLlmAvailable(Boolean(d.llmAvailable)))
      .catch(() => setLlmAvailable(false));
  }, []);

  const result = useMemo(() => runRegex(pattern, flags, text), [pattern, flags, text]);
  const tokens = useMemo(() => explainPattern(pattern), [pattern]);

  const matches = result.ok ? result.matches : [];
  const segments = useMemo(() => buildSegments(text, matches), [text, matches]);

  function toggleFlag(f: string) {
    setFlags((cur) => (cur.includes(f) ? cur.replace(f, "") : cur + f));
  }

  function loadPreset(id: string) {
    const p = PATTERN_LIBRARY.find((x) => x.id === id);
    if (!p) return;
    setPattern(p.pattern);
    setFlags(p.flags || "g");
  }

  async function suggest() {
    if (!nlDesc.trim()) return;
    setNlBusy(true);
    setNlNote(null);
    try {
      const res = await fetch("/api/suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description: nlDesc, text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNlNote(data.detail || data.error || "Request failed.");
        return;
      }
      if (data.pattern) {
        setPattern(data.pattern);
        setFlags(data.flags || "g");
      }
      setNlNote(data.note || "Done.");
    } catch (e) {
      setNlNote((e as Error).message);
    } finally {
      setNlBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">RegexLab</h1>
        <p className="text-sm text-slate-600">
          Build · Test · Explain regex — live match highlight, capture groups, token breakdown, a
          tested pattern library, and optional AI natural-language → pattern.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Matching &amp; groups run on the native <code className="mono">RegExp</code> engine
          (deterministic). AI only <em>suggests</em> a pattern — the engine always decides matches.
        </p>
      </header>

      {/* Pattern + flags */}
      <section className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
        <label className="mb-1 block text-sm font-medium">Pattern</label>
        <div className="flex items-center gap-2">
          <span className="mono text-slate-400">/</span>
          <input
            className="mono w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            value={pattern}
            spellCheck={false}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="e.g. \\d{4}-\\d{2}-\\d{2}"
          />
          <span className="mono text-slate-400">/{flags}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {FLAGS.map(({ f, label }) => (
            <button
              key={f}
              onClick={() => toggleFlag(f)}
              className={`rounded px-2 py-1 text-xs font-medium transition ${
                flags.includes(f)
                  ? "bg-slate-800 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              title={label}
            >
              {f} · {label}
            </button>
          ))}
        </div>

        {!result.ok && (
          <p className="mt-3 rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {result.error}
          </p>
        )}
        {result.ok && (
          <p className="mt-3 text-sm text-slate-600">
            <span className="font-semibold">{result.count}</span> match
            {result.count === 1 ? "" : "es"}
            {result.truncated && " (capped for safety)"}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left: sample text + highlight */}
        <section className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-medium">Sample text</label>
              <button
                className="text-xs text-slate-500 underline hover:text-slate-700"
                onClick={() => setText(SAMPLE_TEXT)}
              >
                reset sample
              </button>
            </div>
            <textarea
              className="mono h-40 w-full resize-y rounded border border-slate-300 p-3 text-sm focus:border-slate-500 focus:outline-none"
              value={text}
              spellCheck={false}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="mt-3">
              <p className="mb-1 text-xs font-medium text-slate-500">Highlighted matches</p>
              <pre className="mono max-h-64 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-3 text-sm leading-relaxed">
                {segments.map((s, i) =>
                  s.matchIdx === null ? (
                    <span key={i}>{s.text}</span>
                  ) : (
                    <mark
                      key={i}
                      className={`${
                        HIGHLIGHT_COLORS[s.matchIdx % HIGHLIGHT_COLORS.length]
                      } rounded px-0.5`}
                      title={`match #${s.matchIdx + 1}`}
                    >
                      {s.text}
                    </mark>
                  )
                )}
              </pre>
            </div>
          </div>

          {/* Capture group table */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-2 text-sm font-medium">Capture groups</p>
            {matches.length === 0 ? (
              <p className="text-sm text-slate-500">No matches to show.</p>
            ) : (
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-1 pr-3">Match</th>
                      <th className="py-1 pr-3">Full</th>
                      <th className="py-1 pr-3">Group</th>
                      <th className="py-1 pr-3">Value</th>
                      <th className="py-1 pr-3">Pos</th>
                    </tr>
                  </thead>
                  <tbody className="mono">
                    {matches.flatMap((m, mi) => {
                      const rows = [
                        <tr key={`${mi}-full`} className="border-t border-slate-100">
                          <td className="py-1 pr-3">#{mi + 1}</td>
                          <td className="py-1 pr-3 text-slate-800">{m.fullMatch}</td>
                          <td className="py-1 pr-3 text-slate-400">full</td>
                          <td className="py-1 pr-3 text-slate-800">{m.fullMatch}</td>
                          <td className="py-1 pr-3 text-slate-500">
                            {m.index}–{m.end}
                          </td>
                        </tr>,
                      ];
                      m.groups.forEach((g) =>
                        rows.push(
                          <tr key={`${mi}-g${g.index}`} className="border-t border-slate-50">
                            <td className="py-1 pr-3"></td>
                            <td className="py-1 pr-3"></td>
                            <td className="py-1 pr-3 text-slate-500">
                              {g.name ? `${g.index} (${g.name})` : g.index}
                            </td>
                            <td className="py-1 pr-3 text-slate-800">
                              {g.value === null ? (
                                <span className="text-slate-300">∅</span>
                              ) : (
                                g.value
                              )}
                            </td>
                            <td className="py-1 pr-3 text-slate-500">
                              {g.start === null ? "—" : `${g.start}–${g.end}`}
                            </td>
                          </tr>
                        )
                      );
                      return rows;
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Right: explain + library + NL */}
        <aside className="space-y-4">
          {/* Explain */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-2 text-sm font-medium">Explain pattern</p>
            {tokens.length === 0 ? (
              <p className="text-sm text-slate-500">Enter a pattern to break it down.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {tokens.map((t, i) => (
                  <li key={i} className="flex gap-2">
                    <code className="mono rounded bg-slate-100 px-1 text-slate-800">{t.token}</code>
                    <span className="text-slate-600">{t.meaning}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Library */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-2 text-sm font-medium">Pattern library</p>
            <div className="flex flex-wrap gap-2">
              {PATTERN_LIBRARY.map((p) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p.id)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100"
                  title={p.description}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* NL -> pattern */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-1 text-sm font-medium">AI: describe → pattern</p>
            <p className="mb-2 text-xs text-slate-500">
              The model only <em>suggests</em> a pattern. The engine runs it and decides the matches.
            </p>
            <textarea
              className="h-16 w-full resize-y rounded border border-slate-300 p-2 text-sm focus:border-slate-500 focus:outline-none disabled:bg-slate-100"
              placeholder="e.g. cocokkan semua tanggal format DD/MM/YYYY"
              value={nlDesc}
              disabled={llmAvailable === false}
              onChange={(e) => setNlDesc(e.target.value)}
            />
            <button
              onClick={suggest}
              disabled={nlBusy || llmAvailable === false || !nlDesc.trim()}
              className="mt-2 w-full rounded bg-slate-800 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {nlBusy ? "Thinking…" : "Suggest pattern"}
            </button>
            {llmAvailable === false && (
              <p className="mt-2 text-xs text-slate-500">
                AI suggestion needs an API key (optional). All matching works without it.
              </p>
            )}
            {nlNote && <p className="mt-2 text-xs text-slate-600">{nlNote}</p>}
          </div>
        </aside>
      </div>

      <footer className="mt-8 text-center text-xs text-slate-400">
        RegexLab · matching by native RegExp · AI suggestion optional · stateless, no data stored
      </footer>
    </main>
  );
}
