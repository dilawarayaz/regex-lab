"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CHEAT_SHEET,
  LIBRARY,
  highlightSegments,
  replaceAll,
  testRegex,
  tokenize,
  type LibraryPattern,
} from "../lib/regex";

const MATCH_COLORS = [
  "bg-amber-200 text-amber-950",
  "bg-emerald-200 text-emerald-950",
  "bg-sky-200 text-sky-950",
  "bg-rose-200 text-rose-950",
  "bg-violet-200 text-violet-950",
  "bg-lime-200 text-lime-950",
  "bg-orange-200 text-orange-950",
  "bg-cyan-200 text-cyan-950",
];

const DEFAULT_PATTERN = "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}";
const DEFAULT_TEXT =
  "Hi team — please email the report to dilawar.fullstack@gmail.com and cc hello@acme.com. The old address admin@old-site (no domain ending) will not work, and neither will @nobody.com.";

const FLAG_DEFS: { flag: string; label: string; hint: string }[] = [
  { flag: "g", label: "g", hint: "Global — find all matches" },
  { flag: "i", label: "i", hint: "Case-insensitive" },
  { flag: "m", label: "m", hint: "Multi-line (^ and $ per line)" },
  { flag: "s", label: "s", hint: "Dot matches newlines too" },
  { flag: "u", label: "u", hint: "Unicode mode" },
];

function copyText(text: string, done: () => void) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text: string, done: () => void) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); done(); } catch { /* ignore */ }
  document.body.removeChild(ta);
}

export default function Home() {
  const [pattern, setPattern] = useState(DEFAULT_PATTERN);
  const [flags, setFlags] = useState<string[]>(["g"]);
  const [text, setText] = useState(DEFAULT_TEXT);
  const [replacement, setReplacement] = useState("[EMAIL]");
  const [copied, setCopied] = useState<string | null>(null);
  const [activeLib, setActiveLib] = useState<string>("Email address");
  const [showCheat, setShowCheat] = useState(false);
  const [saved, setSaved] = useState<LibraryPattern[]>([]);

  const flagStr = flags.join("");
  const result = useMemo(() => testRegex(pattern, flagStr, text), [pattern, flagStr, text]);
  const tokens = useMemo(() => (pattern ? tokenize(pattern) : []), [pattern]);
  const segments = useMemo(
    () => (result.ok ? highlightSegments(text, result.matches) : [{ text, match: false, group: -1 }]),
    [result, text]
  );
  const replaced = useMemo(
    () => replaceAll(pattern, flagStr, text, replacement),
    [pattern, flagStr, text, replacement]
  );

  // Remember the last pattern + text in this browser only.
  useEffect(() => {
    try {
      const raw = localStorage.getItem("regexlab-saved");
      if (raw) setSaved(JSON.parse(raw));
      const last = localStorage.getItem("regexlab-last");
      if (last) {
        const parsed = JSON.parse(last);
        if (typeof parsed.pattern === "string" && parsed.pattern) setPattern(parsed.pattern);
        if (typeof parsed.text === "string" && parsed.text) setText(parsed.text);
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { localStorage.setItem("regexlab-last", JSON.stringify({ pattern, text })); } catch { /* ignore */ }
  }, [pattern, text]);

  const toggleFlag = (f: string) =>
    setFlags((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));

  const loadLibrary = (p: LibraryPattern) => {
    setPattern(p.pattern);
    setFlags(p.flags.split(""));
    setText(p.sample);
    setReplacement(p.replacement ?? "[MATCH]");
    setActiveLib(p.name);
  };

  const saveCurrent = () => {
    const entry: LibraryPattern = {
      name: pattern.length > 28 ? pattern.slice(0, 28) + "…" : pattern,
      description: "Saved from the editor",
      pattern,
      flags: flagStr,
      sample: text,
      replacement,
    };
    const next = [entry, ...saved.filter((s) => s.pattern !== pattern)].slice(0, 6);
    setSaved(next);
    try { localStorage.setItem("regexlab-saved", JSON.stringify(next)); } catch { /* ignore */ }
    flash("saved");
  };

  const flash = (key: string) => {
    setCopied(key);
    setTimeout(() => setCopied(null), 1600);
  };

  const matchCount = result.ok ? result.matches.length : 0;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 font-mono text-xl font-bold text-white">.*</span>
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Regex<span className="text-violet-400">Lab</span>
                </h1>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                Test regular expressions live, see every match highlighted, and read your pattern
                explained in plain English — no sign-up, nothing uploaded, everything runs in your browser.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs leading-relaxed text-slate-400">
              <span className="font-semibold text-slate-200">100% client-side</span>
              <br />Your patterns &amp; test text never leave this page.
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Pattern bar */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
          <label htmlFor="pattern" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Regular expression
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="flex flex-1 items-center overflow-hidden rounded-xl border border-slate-700 bg-slate-950 focus-within:border-violet-500">
              <span className="pl-3 font-mono text-lg text-violet-400">/</span>
              <input
                id="pattern"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                placeholder="e.g. \b\d{4}-\d{2}-\d{2}\b"
                className="min-w-0 flex-1 bg-transparent px-2 py-3 font-mono text-base text-slate-100 outline-none placeholder:text-slate-600"
              />
              <span className="pr-3 font-mono text-lg text-violet-400">/{flagStr}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {FLAG_DEFS.map((f) => (
                <button
                  key={f.flag}
                  type="button"
                  title={f.hint}
                  onClick={() => toggleFlag(f.flag)}
                  className={`h-11 w-11 rounded-lg border font-mono text-sm font-bold transition ${
                    flags.includes(f.flag)
                      ? "border-violet-500 bg-violet-600 text-white"
                      : "border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {!result.ok && (
            <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              ⚠ Invalid pattern — {result.error}
            </p>
          )}
          {result.ok && pattern && (
            <p className="mt-3 text-sm text-slate-400">
              <span className="font-bold text-white">{matchCount}</span> match{matchCount === 1 ? "" : "es"}
              {result.truncated ? " (showing first 200)" : ""} found
              {matchCount > 0 && <span className="text-slate-500"> — highlighted below, each colour is a different match</span>}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyText(pattern, () => flash("pattern"))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
            >
              {copied === "pattern" ? "✓ Copied!" : "Copy pattern"}
            </button>
            <button
              type="button"
              onClick={saveCurrent}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
            >
              {copied === "saved" ? "✓ Saved!" : "★ Save this pattern"}
            </button>
            <button
              type="button"
              onClick={() => { setPattern(""); setText(""); setActiveLib(""); }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
            >
              Clear all
            </button>
          </div>
        </section>

        {/* Explainer */}
        {tokens.length > 0 && (
          <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
            <h2 className="text-lg font-bold text-white">What this pattern means</h2>
            <p className="mt-1 text-sm text-slate-400">Read left to right — each piece explained in plain English.</p>
            <ol className="mt-4 space-y-2">
              {tokens.map((t, i) => (
                <li key={i} className="flex gap-3 rounded-lg bg-slate-950/70 px-3 py-2.5" style={{ marginLeft: Math.min(t.depth, 4) * 14 }}>
                  <code className="shrink-0 rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-sm font-semibold text-violet-300">
                    {t.raw}
                  </code>
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-slate-100">{t.label}</span>
                    <span className="text-sm text-slate-400"> — {t.detail}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Tester */}
        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
            <label htmlFor="test-text" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Test text
            </label>
            <textarea
              id="test-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              spellCheck={false}
              placeholder="Paste or type the text you want to test against…"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-sm leading-relaxed text-slate-100 outline-none placeholder:text-slate-600 focus:border-violet-500"
            />
            <p className="mt-2 text-xs text-slate-500">
              Tip: try the pattern library below — each pattern loads its own sample text.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Matches highlighted</h2>
            <div className="min-h-[13.5rem] whitespace-pre-wrap break-words rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-sm leading-relaxed">
              {segments.map((s, i) =>
                s.match ? (
                  <mark key={i} className={`rounded px-0.5 ${MATCH_COLORS[s.group % MATCH_COLORS.length]}`}>{s.text}</mark>
                ) : (
                  <span key={i} className="text-slate-300">{s.text}</span>
                )
              )}
              {text === "" && <span className="text-slate-600">Your highlighted matches will appear here…</span>}
            </div>
            {result.ok && result.matches.length > 0 && (
              <div className="mt-3 max-h-44 overflow-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">Match</th>
                      <th className="px-3 py-2 font-semibold">At position</th>
                      <th className="px-3 py-2 font-semibold">Groups</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.matches.map((m, i) => (
                      <tr key={i} className="border-t border-slate-800 text-slate-300">
                        <td className="px-3 py-1.5">{i + 1}</td>
                        <td className="px-3 py-1.5 font-mono break-all">{m.text || "(empty match)"}</td>
                        <td className="px-3 py-1.5 font-mono">{m.index}</td>
                        <td className="px-3 py-1.5 font-mono break-all">
                          {m.groups.length === 0 ? "—" : m.groups.map((g, gi) => `$${gi + 1}=${g ?? "∅"}`).join("  ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Replace */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
          <h2 className="text-lg font-bold text-white">Find &amp; replace preview</h2>
          <p className="mt-1 text-sm text-slate-400">
            Use <code className="rounded bg-slate-800 px-1 font-mono text-xs text-violet-300">$1</code>,{" "}
            <code className="rounded bg-slate-800 px-1 font-mono text-xs text-violet-300">$2</code>… to reuse captured groups in the replacement.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              spellCheck={false}
              placeholder="Replacement text, e.g. [EMAIL] or $1@newdomain.com"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-violet-500"
            />
            <button
              type="button"
              onClick={() => replaced.ok && replaced.result !== undefined && copyText(replaced.result, () => flash("replaced"))}
              disabled={!replaced.ok}
              className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-500 disabled:opacity-40"
            >
              {copied === "replaced" ? "✓ Copied!" : "Copy replaced text"}
            </button>
          </div>
          <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-sm leading-relaxed text-slate-300">
            {replaced.ok ? replaced.result : `⚠ ${replaced.error}`}
          </pre>
        </section>

        {/* Pattern library */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
          <h2 className="text-lg font-bold text-white">Pattern library</h2>
          <p className="mt-1 text-sm text-slate-400">Battle-tested patterns for everyday jobs — click one to load it with sample text.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LIBRARY.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => loadLibrary(p)}
                className={`rounded-xl border p-3 text-left transition ${
                  activeLib === p.name
                    ? "border-violet-500 bg-violet-500/10"
                    : "border-slate-700 bg-slate-950 hover:border-slate-500"
                }`}
              >
                <span className="block text-sm font-bold text-white">{p.name}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">{p.description}</span>
                <code className="mt-2 block truncate rounded bg-slate-900 px-2 py-1 font-mono text-xs text-violet-300">{p.pattern}</code>
              </button>
            ))}
          </div>
          {saved.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-bold text-slate-200">Your saved patterns</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {saved.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => loadLibrary(s)}
                    className="rounded-full border border-amber-500/50 bg-amber-500/10 px-3 py-1.5 font-mono text-xs text-amber-300 hover:bg-amber-500/20"
                  >
                    ★ {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Cheat sheet */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:p-5">
          <button type="button" onClick={() => setShowCheat((v) => !v)} className="flex w-full items-center justify-between text-left">
            <span>
              <span className="text-lg font-bold text-white">Regex cheat sheet</span>
              <span className="mt-1 block text-sm text-slate-400">The 30 tokens you will actually use, in one place.</span>
            </span>
            <span className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-300">{showCheat ? "Hide ▲" : "Show ▼"}</span>
          </button>
          {showCheat && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CHEAT_SHEET.map((group) => (
                <div key={group.title} className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                  <h3 className="text-sm font-bold text-violet-300">{group.title}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {group.items.map((item) => (
                      <li key={item.token} className="flex gap-2 text-xs">
                        <code className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono font-semibold text-slate-100">{item.token}</code>
                        <span className="text-slate-400">{item.meaning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-10 border-t border-slate-800 pt-4 pb-2 text-center text-xs leading-relaxed text-slate-500">
          Regex Lab — built with Next.js 14, React, TypeScript &amp; Tailwind CSS. Runs entirely in your browser;
          patterns and test text are never sent anywhere. Open source on GitHub.
        </footer>
      </div>
    </main>
  );
}
