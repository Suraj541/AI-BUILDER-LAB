# AI Builder Lab

An interactive, visual curriculum that teaches developers how to build software with AI — five hands-on simulators plus an AI-powered animated tutor.

Every module is a live simulation. Nothing is a static screenshot: each stage responds to the controls in real time.

---

## Highlights

- **5 interactive modules** — each a split-screen studio with a real control panel and an animated SVG/Framer Motion stage
- **AI Visual Tutor** — ask any question, get a narrated storyboard animated across a six-node architecture canvas
- **$0 to run** — the tutor falls back to hand-authored storyboards when no API key is present
- **Progress saved locally** — `localStorage`, no account, no database, no backend
- **Reduced-motion aware** — every animation respects `prefers-reduced-motion`
- **Responsive** — 35/65 desktop split collapses to a stacked layout with a bottom sheet on mobile

---

## Modules

| # | Module | What you learn | Route |
|---|---|---|---|
| 01 | **Choosing the Right AI Model** | Route each task to the tier that actually fits — with hard constraints (offline work *cannot* reach a cloud tier) | `/lesson/model-router` |
| 02 | **Environment, IDE & Tech Stack** | Match editor and starter stack to what you're building | `/lesson/stack-picker` |
| 03 | **Rules vs. Skills vs. Hooks vs. MCP** | The four control layers around an agent, and what each costs in context tokens | `/lesson/agent-brain` |
| 04 | **Pre-Flight Prompt & Context Checker** | Front-load context so the first attempt is the correct attempt | `/lesson/prompt-checker` |
| 05 | **The Full Build-Verify-Commit Loop** | Ship in small verified steps — including recovering from an injected bug via `git checkout` | `/lesson/build-loop` |

Plus **`/tutor`** — the AI Animated Step-by-Step Tutor.

---

## Getting Started

Requires **Node.js 18+** (developed on Node 24).

```bash
git clone https://github.com/Suraj541/AI-BUILDER-LAB.git
cd AI-BUILDER-LAB
npm install
npm run dev
```

Open **http://localhost:3000**.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |

---

## The AI Tutor

`POST /api/teach` accepts `{ "topic": "..." }` and returns a validated storyboard.

It resolves a director in this order:

1. **Google Gemini** — used when `GEMINI_API_KEY` is set
2. **Ollama** — used when a local daemon responds at `OLLAMA_HOST`
3. **Built-in fallback** — three hand-authored storyboards plus a generic walkthrough

The fallback means **the tutor never crashes and never needs a key**. It costs $0 out of the box.

### Configuration

All variables are optional. Create `.env.local`:

```bash
# Optional — enables live AI generation via Gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.0-flash

# Optional — enables free local inference via Ollama
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

`.env*.local` is gitignored. **Never commit API keys.**

Check which director is live:

```bash
curl http://localhost:3000/api/teach
# {"ok":true,"gemini":false,"ollama":"http://localhost:11434"}
```

### Response Shape

```ts
type NodeId = "user" | "spec" | "agent" | "skills" | "mcp" | "codebase";

type VisualStep = {
  stepNumber: number;
  title: string;
  narration: string;          // max 2 short sentences
  activeNodes: NodeId[];
  activeEdge: { from: NodeId; to: NodeId; label: string } | null;
  highlightColor: "cyan" | "lime" | "amber" | "rose";
};
```

Every provider response passes through a strict validator before it reaches the UI:

- Extracts JSON from fenced markdown or trailing prose
- Accepts `nodes` / `active` as aliases for `activeNodes`
- Drops unknown node ids, rejects self-referencing edges
- Auto-adds edge endpoints to `activeNodes`
- Truncates titles to 64 chars and narration to 220 on word boundaries
- Enforces 3–8 steps, renumbering after any dropped step

A malformed model response degrades to the fallback instead of breaking the stage.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict) |
| UI | React 19 |
| Styling | Tailwind CSS 3 |
| Animation | Framer Motion 12 |
| Icons | lucide-react |
| Fonts | Inter (UI) · JetBrains Mono (code, metrics) |

No database, no auth, no server state. The only server code is one API route.

---

## Project Structure

```
src/
├── app/
│   ├── layout.tsx              # Fonts + root theme
│   ├── page.tsx                # Dashboard
│   ├── not-found.tsx
│   ├── api/teach/route.ts      # The Director (Gemini → Ollama → fallback)
│   ├── lesson/[slug]/page.tsx  # Async params (Next 15)
│   └── tutor/page.tsx
├── components/
│   ├── AnimatedTutor.tsx       # The Stage
│   ├── StudioLayout.tsx        # 35/65 split shell
│   ├── Dashboard.tsx
│   ├── DashboardHeader.tsx
│   ├── LessonCard.tsx
│   ├── MicroPreview.tsx        # Animated card schematics
│   ├── ProgressBadge.tsx
│   ├── StudioTopBar.tsx
│   └── ui/                     # Button, Meter, Segmented, StageFrame, Toggle
├── hooks/
│   ├── useProgress.tsx         # localStorage-backed progress
│   └── useReducedMotion.ts
├── lessons/
│   ├── registry.ts             # Serializable metadata
│   ├── components.ts           # Client-only component map
│   ├── LessonView.tsx
│   ├── ModelRouter.tsx
│   ├── StackPicker.tsx
│   ├── AgentBrain.tsx
│   ├── PromptChecker.tsx
│   └── BuildLoop.tsx
└── lib/
    └── accents.ts              # Four semantic accent tokens
```

### Why the registry is split in two

`registry.ts` holds metadata only; `components.ts` holds the component map.

Merging them would create a cycle — `registry → ModelRouter → StudioLayout → registry` — which crashes at module init on a hard page load. Keeping serializable metadata separate from the component graph also means the server route passes only a slug across the RSC boundary, since functions and Lucide icons cannot be serialized.

---

## Design

| Token | Value |
|---|---|
| Background | `#0A0B0E` |
| Card surface | `#13151C` |
| Elevated | `#1A1D27` |
| Border | `rgba(255,255,255,0.08)` |
| Text primary | `#F3F4F6` |
| Text muted | `#9CA3AF` |
| Cyan — active | `#38BDF8` |
| Lime — verified | `#A3E635` |
| Amber — cost / warning | `#F59E0B` |
| Rose — error | `#F43F5E` |

Four semantic accents, no gradients, no neon. Colour always carries meaning: cyan means active, lime means verified, amber means cost, rose means failure.

---

## Runtime Rules

These three rules are load-bearing in this codebase:

1. **Every component using state, effects, `localStorage`, or Framer Motion starts with `'use client';` on line 1.**
2. **`localStorage` is never read during render** — always inside `useEffect`, so server HTML matches the first client paint and hydration stays clean.
3. **Dynamic route `params` is a Promise** — `const { slug } = await params;`

A UTF-8 BOM before `'use client'` will silently stop Next.js from recognising the directive and quietly demote the component to a server component. If a module ever renders but refuses to respond to input, check line 1 first.

---

## Verification

The app was validated in a real headless browser, not just compiled:

- `npm run typecheck` — clean
- `npm run build` — 10/10 routes pre-rendered, zero errors
- All 7 routes return 200; unknown slugs return 404
- All five modules hydrate and respond to input, with **zero console errors**
- Progress persists across reloads via `localStorage`
- Tutor auto-advances every 4s, pause/prev/next and timeline jumps work
- Mobile at 390×844: no horizontal overflow
- 25 validator checks covering malformed model output

---

## License

MIT

