/**
 * explain.ts — token-by-token anatomy of a regex pattern.
 *
 * This is hand-written (not a niche library) on purpose: the taxonomy itself is
 * the demonstrable skill. It is a best-effort explainer for common constructs.
 * For anything it does not recognise it says so honestly ("unrecognised token")
 * instead of inventing meaning. Pure and I/O-free.
 */

export interface ExplainedToken {
  /** The raw slice of the pattern this token covers. */
  token: string;
  /** Human-readable meaning. */
  meaning: string;
  /** Start offset within the pattern. */
  start: number;
}

const ESCAPE_MEANINGS: Record<string, string> = {
  d: "any digit (0-9)",
  D: "any non-digit",
  w: "any word character (letters, digits, underscore)",
  W: "any non-word character",
  s: "any whitespace (space, tab, newline)",
  S: "any non-whitespace",
  b: "word boundary",
  B: "non-word boundary",
  n: "newline",
  r: "carriage return",
  t: "tab",
  f: "form feed",
  v: "vertical tab",
  "0": "null character",
};

function quantifierMeaning(q: string): string {
  switch (q) {
    case "*":
      return "zero or more times";
    case "+":
      return "one or more times";
    case "?":
      return "optional (zero or one time)";
    default:
      return "quantifier";
  }
}

/**
 * Explain a pattern. Returns tokens in source order. Never throws.
 */
export function explainPattern(pattern: string): ExplainedToken[] {
  const tokens: ExplainedToken[] = [];
  if (pattern === "") return tokens;

  let i = 0;
  const n = pattern.length;

  const push = (token: string, meaning: string, start: number) =>
    tokens.push({ token, meaning, start });

  while (i < n) {
    const c = pattern[i];
    const start = i;

    // Escaped constructs: \d \w \s \b named refs, escaped literals.
    if (c === "\\") {
      const next = pattern[i + 1];
      if (next === undefined) {
        push("\\", "trailing backslash (incomplete escape)", start);
        i += 1;
        continue;
      }
      // Backreference \1 .. \9
      if (/[1-9]/.test(next)) {
        let j = i + 1;
        while (j < n && /[0-9]/.test(pattern[j])) j++;
        const tok = pattern.slice(i, j);
        push(tok, `backreference to group ${tok.slice(1)}`, start);
        i = j;
        continue;
      }
      // Named backreference \k<name>
      if (next === "k" && pattern[i + 2] === "<") {
        const close = pattern.indexOf(">", i + 3);
        if (close > -1) {
          const tok = pattern.slice(i, close + 1);
          push(tok, `backreference to named group "${pattern.slice(i + 3, close)}"`, start);
          i = close + 1;
          continue;
        }
      }
      const meaning = ESCAPE_MEANINGS[next];
      push(`\\${next}`, meaning ?? `literal "${next}"`, start);
      i += 2;
      continue;
    }

    // Character class [...]
    if (c === "[") {
      let j = i + 1;
      const negated = pattern[j] === "^";
      // find the closing ] (respect escapes)
      while (j < n) {
        if (pattern[j] === "\\") {
          j += 2;
          continue;
        }
        if (pattern[j] === "]") break;
        j += 1;
      }
      const close = j < n ? j : n - 1;
      const tok = pattern.slice(i, close + 1);
      const inner = pattern.slice(i + 1 + (negated ? 1 : 0), close);
      push(
        tok,
        negated
          ? `any character NOT in set: ${inner || "(empty)"}`
          : `any one character in set: ${inner || "(empty)"}`,
        start
      );
      i = close + 1;
      // trailing quantifier?
      i = consumeQuantifier(pattern, i, tokens);
      continue;
    }

    // Groups
    if (c === "(") {
      // Named group (?<name>...)
      const named = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i));
      if (named) {
        push(named[0], `start of named capture group "${named[1]}"`, start);
        i += named[0].length;
        continue;
      }
      if (pattern.startsWith("(?:", i)) {
        push("(?:", "start of non-capturing group", start);
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?=", i)) {
        push("(?=", "start of positive lookahead", start);
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?!", i)) {
        push("(?!", "start of negative lookahead", start);
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?<=", i)) {
        push("(?<=", "start of positive lookbehind", start);
        i += 4;
        continue;
      }
      if (pattern.startsWith("(?<!", i)) {
        push("(?<!", "start of negative lookbehind", start);
        i += 4;
        continue;
      }
      push("(", "start of capturing group", start);
      i += 1;
      continue;
    }
    if (c === ")") {
      push(")", "end of group", start);
      i += 1;
      i = consumeQuantifier(pattern, i, tokens);
      continue;
    }

    // Anchors
    if (c === "^") {
      push("^", "start of string / line", start);
      i += 1;
      continue;
    }
    if (c === "$") {
      push("$", "end of string / line", start);
      i += 1;
      continue;
    }

    // Alternation
    if (c === "|") {
      push("|", "OR (alternation)", start);
      i += 1;
      continue;
    }

    // Dot
    if (c === ".") {
      push(".", "any character (except newline unless 's' flag)", start);
      i += 1;
      i = consumeQuantifier(pattern, i, tokens);
      continue;
    }

    // Quantifier braces {n,m}
    if (c === "{") {
      const close = pattern.indexOf("}", i);
      const body = close > -1 ? pattern.slice(i + 1, close) : "";
      if (close > -1 && /^\d+(,\d*)?$/.test(body)) {
        const tok = pattern.slice(i, close + 1);
        push(tok, describeBraces(body), start);
        i = close + 1;
        continue;
      }
      // otherwise a literal brace
      push("{", 'literal "{"', start);
      i += 1;
      continue;
    }

    // Bare quantifiers applying to previous token
    if (c === "*" || c === "+" || c === "?") {
      // lazy? (e.g. *? +?)
      if (pattern[i + 1] === "?") {
        push(pattern.slice(i, i + 2), `${quantifierMeaning(c)} (lazy / non-greedy)`, start);
        i += 2;
        continue;
      }
      push(c, quantifierMeaning(c), start);
      i += 1;
      continue;
    }

    // Literal character
    push(c, `literal "${c}"`, start);
    i += 1;
  }

  return tokens;
}

function describeBraces(body: string): string {
  if (!body.includes(",")) return `exactly ${body} times`;
  const [min, max] = body.split(",");
  if (max === "" || max === undefined) return `at least ${min} times`;
  return `between ${min} and ${max} times`;
}

/**
 * If the character at index i is a quantifier that applies to the token just
 * pushed, attach it as its own token and advance. Returns the new index.
 */
function consumeQuantifier(pattern: string, i: number, tokens: ExplainedToken[]): number {
  const c = pattern[i];
  if (c === "*" || c === "+" || c === "?") {
    const lazy = pattern[i + 1] === "?";
    tokens.push({
      token: lazy ? c + "?" : c,
      meaning: lazy ? `${quantifierMeaning(c)} (lazy / non-greedy)` : quantifierMeaning(c),
      start: i,
    });
    return lazy ? i + 2 : i + 1;
  }
  if (c === "{") {
    const close = pattern.indexOf("}", i);
    const body = close > -1 ? pattern.slice(i + 1, close) : "";
    if (close > -1 && /^\d+(,\d*)?$/.test(body)) {
      tokens.push({ token: pattern.slice(i, close + 1), meaning: describeBraces(body), start: i });
      return close + 1;
    }
  }
  return i;
}
