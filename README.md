# Regex Lab — Test, Explain & Master Regular Expressions

Stop guessing what your regex does. **Regex Lab** tests regular expressions live with colour-highlighted matches, explains every piece of your pattern in plain English, previews find & replace, and ships a library of battle-tested patterns — all in the browser, no sign-up, nothing uploaded.

**Live demo:** https://regex-lab-dilawars-projects-825d5766.vercel.app/

## Features

- **Live regex tester** — type a pattern and test text, see every match highlighted in colour with a match count and a per-match table (position + captured groups `$1`, `$2`…)
- **Plain-English explainer** — each token of your pattern is decoded: anchors, character sets, quantifiers (greedy vs lazy), groups, lookaheads/lookbehinds, backreferences and more
- **Flags** — toggle `g`, `i`, `m`, `s`, `u` with one click
- **Find & replace preview** — try replacements with `$1` group references and copy the result
- **Pattern library** — 12 ready-made patterns (email, URL, phone, date, hex colour, hashtags, IPv4, slug, strong-password check, duplicate words, HTML tags, money) each with sample text
- **Regex cheat sheet** — the 30 tokens you will actually use, in one place
- **Save your patterns** — star a pattern to keep it in your browser (localStorage); your last pattern and test text are remembered too
- **Friendly errors** — an invalid pattern shows a clear message instead of breaking the page
- **100% private** — everything runs client-side; patterns and test text never leave your browser

## Tech stack

- Next.js 14 (App Router) + React 18 + TypeScript
- Tailwind CSS
- No backend, no API keys, no dependencies beyond React/Next

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and try the email pattern on the sample text.

## How the explainer works

`lib/regex.ts` tokenizes the pattern (character classes, groups incl. named groups and lookarounds, quantifiers, escapes, alternation, anchors) and turns each token into a one-line plain-English explanation. Matching uses the native `RegExp` engine with guards against empty-match infinite loops and a 200-match cap.
