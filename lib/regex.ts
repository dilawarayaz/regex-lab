// Regex Lab — client-side regex engine: tokenizer + plain-English explainer
// + safe test/replace helpers. No dependencies, nothing leaves the browser.

export interface Token {
  raw: string;
  kind:
    | "anchor"
    | "class"
    | "quantifier"
    | "group"
    | "escape"
    | "alternation"
    | "literal"
    | "dot";
  label: string;
  detail: string;
  depth: number;
}

export interface RegexError {
  message: string;
}

const ESCAPE_DESCRIPTIONS: Record<string, { label: string; detail: string }> = {
  d: { label: "Digit", detail: "Matches any digit 0–9" },
  D: { label: "Not a digit", detail: "Matches any character that is not a digit" },
  w: { label: "Word character", detail: "Matches any letter, digit or underscore (a–z, A–Z, 0–9, _)" },
  W: { label: "Not a word character", detail: "Matches any character that is not a letter, digit or underscore" },
  s: { label: "Whitespace", detail: "Matches a space, tab or line break" },
  S: { label: "Not whitespace", detail: "Matches any character that is not whitespace" },
  b: { label: "Word boundary", detail: "Matches the invisible edge between a word character and a non-word character" },
  B: { label: "Not a word boundary", detail: "Matches where there is no word boundary" },
  n: { label: "New line", detail: "Matches a line-feed character" },
  r: { label: "Carriage return", detail: "Matches a carriage-return character" },
  t: { label: "Tab", detail: "Matches a tab character" },
  ".": { label: "Literal dot", detail: "Matches a literal full-stop character" },
  "/": { label: "Literal slash", detail: "Matches a literal / character" },
  "\\": { label: "Literal backslash", detail: "Matches a literal \\ character" },
};

function describeClassBody(body: string): { label: string; detail: string } {
  const negated = body.startsWith("^");
  const inner = negated ? body.slice(1) : body;
  const parts: string[] = [];
  let i = 0;
  while (i < inner.length) {
    const ch = inner[i];
    if (ch === "\\" && i + 1 < inner.length) {
      const esc = ESCAPE_DESCRIPTIONS[inner[i + 1]];
      parts.push(esc ? esc.label.toLowerCase() : `\\${inner[i + 1]}`);
      i += 2;
      continue;
    }
    if (i + 2 < inner.length && inner[i + 1] === "-") {
      parts.push(`${inner[i]} to ${inner[i + 2]}`);
      i += 3;
      continue;
    }
    parts.push(ch === "-" ? "hyphen" : ch);
    i += 1;
  }
  const joined = parts.length === 0 ? "nothing" : parts.join(", ");
  return {
    label: negated ? "Negated character set" : "Character set",
    detail: negated
      ? `Matches any single character EXCEPT: ${joined}`
      : `Matches any single character from: ${joined}`,
  };
}

function describeQuantifier(q: string, lazy: boolean, prev: string): { label: string; detail: string } {
  const mode = lazy ? " (lazy — matches as few as possible)" : " (greedy — matches as much as possible)";
  if (q === "*") return { label: "Zero or more", detail: `Matches the previous item (${prev}) zero or more times${mode}` };
  if (q === "+") return { label: "One or more", detail: `Matches the previous item (${prev}) one or more times${mode}` };
  if (q === "?") return { label: "Optional", detail: `Matches the previous item (${prev}) zero or one time — it is optional${mode}` };
  const m = q.match(/^\{(\d+)(?:,(\d*))?\}$/);
  if (m) {
    const [, n, max] = m;
    if (max === undefined) return { label: `Exactly ${n}`, detail: `Matches the previous item (${prev}) exactly ${n} times${mode}` };
    if (max === "") return { label: `At least ${n}`, detail: `Matches the previous item (${prev}) ${n} or more times${mode}` };
    return { label: `Between ${n} and ${max}`, detail: `Matches the previous item (${prev}) between ${n} and ${max} times${mode}` };
  }
  return { label: "Quantifier", detail: `Repeats the previous item (${prev})` };
}

/** Tokenize a regex pattern into human-explainable pieces. Never throws. */
export function tokenize(pattern: string): Token[] {
  const tokens: Token[] = [];
  let depth = 0;
  let i = 0;
  const prevLabel = () => (tokens.length ? tokens[tokens.length - 1].label : "the start");

  while (i < pattern.length) {
    const ch = pattern[i];

    // Character class [...]
    if (ch === "[") {
      let j = i + 1;
      if (pattern[j] === "^") j++;
      if (pattern[j] === "]") j++; // literal ] as first char
      while (j < pattern.length && pattern[j] !== "]") {
        if (pattern[j] === "\\") j++;
        j++;
      }
      const raw = pattern.slice(i, Math.min(j + 1, pattern.length));
      const body = raw.slice(1, raw.endsWith("]") ? -1 : undefined);
      const { label, detail } = describeClassBody(body);
      tokens.push({ raw, kind: "class", label, detail, depth });
      i = Math.min(j + 1, pattern.length);
      continue;
    }

    // Groups
    if (ch === "(") {
      const rest = pattern.slice(i);
      let label = "Capturing group";
      let detail = "Groups the pattern inside so it can be repeated or captured as $1, $2…";
      let consumed = 1;
      if (rest.startsWith("(?:") ) { label = "Non-capturing group"; detail = "Groups the pattern inside for repetition or alternation, without capturing it"; consumed = 3; }
      else if (rest.startsWith("(?<=")) { label = "Positive lookbehind"; detail = "Asserts the text BEFORE this point matches the pattern inside — without consuming it"; consumed = 4; }
      else if (rest.startsWith("(?<!")) { label = "Negative lookbehind"; detail = "Asserts the text BEFORE this point does NOT match the pattern inside"; consumed = 4; }
      else if (rest.startsWith("(?=")) { label = "Positive lookahead"; detail = "Asserts the text AFTER this point matches the pattern inside — without consuming it"; consumed = 3; }
      else if (rest.startsWith("?!")) { label = "Negative lookahead"; detail = "Asserts the text AFTER this point does NOT match the pattern inside"; consumed = 3; }
      else if (rest.startsWith("(?<")) {
        const end = rest.indexOf(">");
        if (end > 3) {
          label = `Named group “${rest.slice(3, end)}”`;
          detail = `Captures the match inside as a named group “${rest.slice(3, end)}” (use $.${rest.slice(3, end)} in replacements)`;
          consumed = end + 1;
        }
      }
      tokens.push({ raw: pattern.slice(i, i + consumed), kind: "group", label, detail, depth });
      depth++;
      i += consumed;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      tokens.push({ raw: ")", kind: "group", label: "End of group", detail: "Closes the group opened earlier", depth });
      i++;
      continue;
    }

    // Alternation
    if (ch === "|") {
      tokens.push({ raw: "|", kind: "alternation", label: "OR", detail: "Matches either the pattern on the left or the pattern on the right", depth });
      i++;
      continue;
    }

    // Anchors
    if (ch === "^") { tokens.push({ raw: "^", kind: "anchor", label: "Start of text", detail: "Matches only at the very start of the text (or start of a line with the m flag)", depth }); i++; continue; }
    if (ch === "$") { tokens.push({ raw: "$", kind: "anchor", label: "End of text", detail: "Matches only at the very end of the text (or end of a line with the m flag)", depth }); i++; continue; }

    // Dot
    if (ch === ".") { tokens.push({ raw: ".", kind: "dot", label: "Any character", detail: "Matches any single character except a line break (with the s flag, line breaks too)", depth }); i++; continue; }

    // Quantifiers
    if (ch === "*" || ch === "+" || ch === "?") {
      let lazy = false;
      let j = i + 1;
      if (pattern[j] === "?") { lazy = true; j++; }
      const raw = pattern.slice(i, j);
      const { label, detail } = describeQuantifier(ch, lazy, prevLabel());
      tokens.push({ raw, kind: "quantifier", label, detail, depth });
      i = j;
      continue;
    }
    if (ch === "{") {
      const m = pattern.slice(i).match(/^\{\d+(?:,\d*)?\}/);
      if (m) {
        let lazy = false;
        let j = i + m[0].length;
        if (pattern[j] === "?") { lazy = true; j++; }
        const raw = pattern.slice(i, j);
        const { label, detail } = describeQuantifier(m[0], lazy, prevLabel());
        tokens.push({ raw, kind: "quantifier", label, detail, depth });
        i = j;
        continue;
      }
      tokens.push({ raw: "{", kind: "literal", label: "Literal “{”", detail: "Matches a literal { character", depth });
      i++;
      continue;
    }

    // Escapes
    if (ch === "\\") {
      const next = pattern[i + 1];
      if (next === undefined) {
        tokens.push({ raw: "\\", kind: "escape", label: "Trailing backslash", detail: "A backslash with nothing after it — this is an error in most regex engines", depth });
        i++;
        continue;
      }
      const esc = ESCAPE_DESCRIPTIONS[next];
      if (esc) {
        tokens.push({ raw: `\\${next}`, kind: "escape", label: esc.label, detail: esc.detail, depth });
      } else if (/[0-9]/.test(next)) {
        tokens.push({ raw: `\\${next}`, kind: "escape", label: `Backreference \\${next}`, detail: `Matches the exact text captured by group ${next} earlier in this pattern`, depth });
      } else {
        tokens.push({ raw: `\\${next}`, kind: "escape", label: `Literal “${next}”`, detail: `Matches a literal ${next} character`, depth });
      }
      i += 2;
      continue;
    }

    // Plain literal
    tokens.push({ raw: ch, kind: "literal", label: `Literal “${ch}”`, detail: `Matches the character ${ch} exactly`, depth });
    i++;
  }
  return tokens;
}

export interface MatchInfo {
  index: number;
  text: string;
  groups: (string | undefined)[];
}

export interface TestResult {
  ok: boolean;
  error?: string;
  matches: MatchInfo[];
  truncated: boolean;
}

const MAX_MATCHES = 200;
const MAX_TEXT = 50000;

/** Run a regex against text. Safe: catches bad patterns, caps matches, guards empty-match loops. */
export function testRegex(pattern: string, flags: string, text: string): TestResult {
  if (!pattern) return { ok: true, matches: [], truncated: false };
  let re: RegExp;
  try {
    re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid regular expression", matches: [], truncated: false };
  }
  const safeText = text.slice(0, MAX_TEXT);
  const matches: MatchInfo[] = [];
  let truncated = false;
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(safeText)) !== null) {
    matches.push({ index: m.index, text: m[0], groups: Array.from(m).slice(1) });
    if (matches.length >= MAX_MATCHES) { truncated = true; break; }
    if (m[0] === "") re.lastIndex++; // avoid infinite loop on empty matches
  }
  return { ok: true, matches, truncated };
}

/** Apply a replacement. Returns null + error on a bad pattern. */
export function replaceAll(pattern: string, flags: string, text: string, replacement: string): { ok: boolean; result?: string; error?: string } {
  if (!pattern) return { ok: true, result: text };
  let re: RegExp;
  try {
    re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid regular expression" };
  }
  try {
    return { ok: true, result: text.replace(re, replacement) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Replacement failed" };
  }
}

/** Build highlighted segments for the test text from match info. */
export function highlightSegments(text: string, matches: MatchInfo[]): { text: string; match: boolean; group: number }[] {
  const segments: { text: string; match: boolean; group: number }[] = [];
  let cursor = 0;
  matches.forEach((m, gi) => {
    if (m.index > cursor) segments.push({ text: text.slice(cursor, m.index), match: false, group: -1 });
    if (m.text.length > 0) segments.push({ text: m.text, match: true, group: gi % 8 });
    cursor = m.index + m.text.length;
  });
  if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false, group: -1 });
  if (segments.length === 0) segments.push({ text, match: false, group: -1 });
  return segments;
}

export interface LibraryPattern {
  name: string;
  description: string;
  pattern: string;
  flags: string;
  sample: string;
  replacement?: string;
}

export const LIBRARY: LibraryPattern[] = [
  {
    name: "Email address",
    description: "Finds email addresses like name@example.com",
    pattern: "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}",
    flags: "g",
    sample: "Contact us at hello@acme.com or support@shop.io — not at @broken or user@.com",
  },
  {
    name: "URL / website link",
    description: "Finds http(s) links in text",
    pattern: "https?://[\\w.-]+(?:\\.[a-z]{2,})(?:/[^\\s]*)?",
    flags: "gi",
    sample: "Visit https://example.com/pricing or http://blog.test.co.uk/post?id=42 for details.",
  },
  {
    name: "Phone number",
    description: "International phone numbers with optional + and spaces/dashes",
    pattern: "\\+?\\d[\\d\\s().-]{7,}\\d",
    flags: "g",
    sample: "Call +1 (555) 123-4567 or 0044 20 7946 0958. Office: 555-0134.",
  },
  {
    name: "Date (YYYY-MM-DD)",
    description: "ISO dates like 2026-12-04",
    pattern: "\\b\\d{4}-\\d{2}-\\d{2}\\b",
    flags: "g",
    sample: "Launched 2026-12-04, updated 2025-01-31. Not a date: 2026-13-45.",
  },
  {
    name: "Hex colour",
    description: "CSS hex colours (#fff or #4f46e5)",
    pattern: "#(?:[0-9a-fA-F]{3}){1,2}\\b",
    flags: "g",
    sample: "Brand colours: #4f46e5, #fff and #10b981. Not a colour: #xyz123.",
  },
  {
    name: "Hashtags & mentions",
    description: "Social hashtags and @mentions",
    pattern: "[#@][A-Za-z0-9_]+",
    flags: "g",
    sample: "Loving #BuildInPublic and #NextJS — thanks @dilawar for the demo!",
  },
  {
    name: "IPv4 address",
    description: "Dotted-quad IP addresses",
    pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b",
    flags: "g",
    sample: "Server 192.168.0.1 responded; gateway 10.0.0.254 is up. 999.999.999.999 also matches loosely.",
  },
  {
    name: "Slug / username",
    description: "Lowercase letters, numbers and hyphens only",
    pattern: "\\b[a-z0-9]+(?:-[a-z0-9]+)*\\b",
    flags: "g",
    sample: "my-cool-post-2026 is a valid slug. NotValid_Slug has capitals and underscores.",
  },
  {
    name: "Strong password check",
    description: "8+ chars with upper, lower, digit and symbol (lookaheads)",
    pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{8,}$",
    flags: "gm",
    sample: "Passw0rd!\nweakpass\nStr0ng#Key\nshort1!",
  },
  {
    name: "Duplicate words",
    description: "Finds a word repeated right after itself (backreference)",
    pattern: "\\b(\\w+)\\s+\\1\\b",
    flags: "gi",
    sample: "This is is a test test of the the duplicate word finder.",
  },
  {
    name: "HTML tags",
    description: "Opening and closing HTML tags",
    pattern: "</?[a-zA-Z][^>]*>",
    flags: "g",
    sample: "<div class=\"card\"><p>Hello <b>world</b></p></div>",
  },
  {
    name: "Money amounts",
    description: "$ amounts with commas and optional cents",
    pattern: "\\$\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?",
    flags: "g",
    sample: "Prices: $19.99, $1,250 and $5. The $ sign alone is not a price.",
  },
];

export const CHEAT_SHEET: { title: string; items: { token: string; meaning: string }[] }[] = [
  {
    title: "Anchors",
    items: [
      { token: "^", meaning: "Start of text / line" },
      { token: "$", meaning: "End of text / line" },
      { token: "\\b", meaning: "Word boundary" },
      { token: "\\B", meaning: "Not a word boundary" },
    ],
  },
  {
    title: "Character classes",
    items: [
      { token: ".", meaning: "Any character except newline" },
      { token: "\\d", meaning: "Digit (0–9)" },
      { token: "\\w", meaning: "Letter, digit or _" },
      { token: "\\s", meaning: "Whitespace" },
      { token: "[abc]", meaning: "One of a, b or c" },
      { token: "[^abc]", meaning: "Anything except a, b, c" },
      { token: "[a-z]", meaning: "A range, a to z" },
    ],
  },
  {
    title: "Quantifiers",
    items: [
      { token: "*", meaning: "0 or more" },
      { token: "+", meaning: "1 or more" },
      { token: "?", meaning: "0 or 1 (optional)" },
      { token: "{n}", meaning: "Exactly n times" },
      { token: "{n,}", meaning: "n or more times" },
      { token: "{n,m}", meaning: "Between n and m times" },
      { token: "*?", meaning: "Lazy version (as few as possible)" },
    ],
  },
  {
    title: "Groups & logic",
    items: [
      { token: "(abc)", meaning: "Capturing group" },
      { token: "(?:abc)", meaning: "Non-capturing group" },
      { token: "(?<name>)", meaning: "Named group" },
      { token: "a|b", meaning: "a or b" },
      { token: "(?=…)", meaning: "Lookahead (asserts what follows)" },
      { token: "(?!…)", meaning: "Negative lookahead" },
      { token: "\\1", meaning: "Backreference to group 1" },
    ],
  },
  {
    title: "Flags",
    items: [
      { token: "g", meaning: "Global — find all matches" },
      { token: "i", meaning: "Case-insensitive" },
      { token: "m", meaning: "^ and $ match line starts/ends" },
      { token: "s", meaning: ". also matches newlines" },
      { token: "u", meaning: "Unicode mode" },
    ],
  },
];
