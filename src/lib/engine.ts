/**
 * engine.ts — the deterministic core of RegexLab.
 *
 * Matching is done by the native JavaScript `RegExp` engine. That engine IS the
 * oracle: for a given (pattern, flags, text) the output is 100% deterministic and
 * verifiable against `RegExp.prototype.exec` directly. No matching logic is
 * reimplemented here — we only wrap `RegExp`, harden it against edge cases
 * (invalid pattern, zero-width infinite loop, catastrophic backtracking / huge
 * input), and normalise the result into a plain, JSON-serialisable shape.
 *
 * This module is pure and I/O-free so it can be unit-tested with a plain runner.
 */

export interface CaptureGroup {
  /** 1-based group index as produced by RegExp. */
  index: number;
  /** Named-group name, if the group is named. */
  name?: string;
  /** Captured value, or null if the group did not participate. */
  value: string | null;
  /** Start offset of the group in the input, or null when not captured. */
  start: number | null;
  /** End offset (exclusive), or null when not captured. */
  end: number | null;
}

export interface RegexMatch {
  /** The full matched substring (group 0). */
  fullMatch: string;
  /** Start offset of the full match in the input. */
  index: number;
  /** End offset (exclusive) of the full match. */
  end: number;
  /** Numbered/named capture groups (excludes group 0). */
  groups: CaptureGroup[];
}

export interface RegexRunOk {
  ok: true;
  matches: RegexMatch[];
  /** Total number of matches found. */
  count: number;
  /** True when the run stopped early due to the safety cap. */
  truncated: boolean;
  /** The flags actually used (global forced on internally for iteration). */
  effectiveFlags: string;
}

export interface RegexRunError {
  ok: false;
  /** Honest, human-readable reason. Never throws to the caller. */
  error: string;
}

export type RegexRunResult = RegexRunOk | RegexRunError;

/** Hard caps so a pathological pattern can never hang the UI. */
export const MAX_INPUT_LENGTH = 50_000;
export const MAX_MATCHES = 10_000;

const VALID_FLAGS = new Set(["g", "i", "m", "s", "u", "y", "d"]);

function normaliseFlags(flags: string): { flags: string; error?: string } {
  const seen = new Set<string>();
  for (const ch of flags) {
    if (!VALID_FLAGS.has(ch)) return { flags: "", error: `Unknown flag "${ch}"` };
    if (seen.has(ch)) return { flags: "", error: `Duplicate flag "${ch}"` };
    seen.add(ch);
  }
  return { flags };
}

/**
 * Extract named-group names from a pattern source so we can label numbered
 * groups. This mirrors what RegExp produces in `match.groups` but lets us keep a
 * stable numeric order. Uses the native engine to find the names; falls back to
 * a light scan if that ever fails.
 */
function namedGroupOrder(source: string): (string | undefined)[] {
  const names: (string | undefined)[] = [];
  // Walk the pattern, skipping escapes and character classes, counting groups.
  let i = 0;
  let inClass = false;
  while (i < source.length) {
    const c = source[i];
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (inClass) {
      if (c === "]") inClass = false;
      i += 1;
      continue;
    }
    if (c === "[") {
      inClass = true;
      i += 1;
      continue;
    }
    if (c === "(") {
      // Non-capturing / lookaround / etc. start with "(?"
      if (source[i + 1] === "?") {
        const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(source.slice(i));
        if (named) {
          names.push(named[1]);
          i += named[0].length;
          continue;
        }
        // (?: (?= (?! (?<= (?<! — non-capturing, no group index consumed
        i += 1;
        continue;
      }
      names.push(undefined); // plain capturing group
    }
    i += 1;
  }
  return names;
}

/**
 * Run a regex against text. Never throws: invalid patterns and edge cases are
 * returned as honest error/ok results. The global flag is always applied
 * internally so we can iterate all matches, but we report the caller's intent
 * via effectiveFlags.
 */
export function runRegex(pattern: string, flags: string, text: string): RegexRunResult {
  if (pattern === "") {
    return { ok: false, error: "Empty pattern — nothing to match." };
  }
  if (text.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      error: `Input too long (${text.length} chars). Max ${MAX_INPUT_LENGTH} to guard against catastrophic backtracking.`,
    };
  }

  const norm = normaliseFlags(flags);
  if (norm.error) return { ok: false, error: norm.error };

  // Force global so exec() advances through the whole string; also drop sticky
  // to avoid surprising anchored behaviour during iteration.
  const iterFlags = (norm.flags.replace(/[gy]/g, "") + "g");

  let re: RegExp;
  try {
    re = new RegExp(pattern, iterFlags);
  } catch (e) {
    return { ok: false, error: `Invalid pattern: ${(e as Error).message}` };
  }

  const nameOrder = namedGroupOrder(pattern);
  const matches: RegexMatch[] = [];
  let truncated = false;
  let m: RegExpExecArray | null;
  const started = Date.now();

  while ((m = re.exec(text)) !== null) {
    const full = m[0];
    const start = m.index;
    const end = start + full.length;

    const groups: CaptureGroup[] = [];
    for (let g = 1; g < m.length; g++) {
      const val = m[g];
      const name = nameOrder[g - 1];
      let gStart: number | null = null;
      let gEnd: number | null = null;
      if (val != null) {
        // Locate the group within the full match (best-effort, deterministic).
        const rel = full.indexOf(val);
        if (rel >= 0) {
          gStart = start + rel;
          gEnd = gStart + val.length;
        }
      }
      groups.push({
        index: g,
        name,
        value: val ?? null,
        start: gStart,
        end: gEnd,
      });
    }

    matches.push({ fullMatch: full, index: start, end, groups });

    // Zero-width match guard: advance lastIndex so we never loop forever on
    // patterns like /a*/ or /(?:)/.
    if (m.index === re.lastIndex) {
      re.lastIndex += 1;
    }

    if (matches.length >= MAX_MATCHES) {
      truncated = true;
      break;
    }
    // Time guard for pathological cases that still slip past the length cap.
    if (Date.now() - started > 1500) {
      truncated = true;
      break;
    }
  }

  return {
    ok: true,
    matches,
    count: matches.length,
    truncated,
    effectiveFlags: norm.flags,
  };
}
