# resume-builder

> AI-powered markdown resume editor — describe a change, watch GPT-4.1 edit your content, CSS, and layout live.

![Preview](https://raw.githubusercontent.com/chinmayraj28/resume-builder/main/preview.png)

A local-first resume builder where you write in Markdown and an AI agent handles the rest. Ask it to redesign your layout, rewrite bullets, tweak spacing, or switch fonts — it reads your files, makes targeted edits, and you see the result instantly in the live preview.

---

## Features

- **AI Assistant (agentic)** — a Lovable-style chat panel in the editor. Prompt natural-language changes ("make it two-column", "use a blue accent", "rewrite my bullets") and an OpenAI-powered agent edits your `resume.md` / `resume.css` / `settings.css` directly. Changes stream in live and the preview updates instantly. The model has full read/write access to content, styling, layout, fonts, and print settings — so it can customize as much as a human designer.
- **Live hot-reload** — edit `resume.md` in any editor (or let an agent do it), preview updates instantly via Server-Sent Events
- **Side-by-side editor** — built-in textarea editor with unsaved-change indicator and ⌘S / Ctrl+S save
- **Zoom controls** — 50 / 75 / 100 / 125 % and a *Fit* mode that calculates the best scale for your screen
- **Print / PDF** — triggers browser print on the isolated iframe so you get a clean letter-size PDF with no UI chrome
- **Template variables** — define `@KEY=value` at the top of your markdown, use `{KEY}` anywhere in the document
- **Custom CSS** — drop a `resume.css` and `settings.css` alongside your markdown; they apply automatically
- **Zero config** — point at any `.md` file, works out of the box

---

## Quick Start

```bash
git clone https://github.com/chinmayraj28/resume-builder.git
cd resume-builder
npm install

# Enable the AI Assistant: paste your OpenAI key
cp .env.example .env
# then edit .env and set OPENAI_API_KEY=sk-...

npm run dev
# open http://localhost:3000
```

### AI Assistant setup

The AI panel needs an OpenAI API key. Get one at [platform.openai.com/api-keys](https://platform.openai.com/api-keys), then in `.env`:

```
OPENAI_API_KEY=sk-...
# optional, defaults to gpt-4.1
# OPENAI_MODEL=gpt-4.1
```

Restart the dev server after editing `.env`. Open any resume in the editor and click **AI** (⌘I) to start prompting. Without a key the rest of the app still works — only the AI panel is disabled.

---

## Usage

```bash
npm run dev      # Next.js app  →  http://localhost:3000
npm run preview  # Lightweight Express server  →  http://localhost:3456
```

The Next.js app (`npm run dev`) is the primary interface — it includes the landing page, the editor, and the full animation experience.

`server.js` is a zero-dependency fallback (Express + marked only) if you want a minimal preview without the Next.js overhead.

---

## Markdown Format

Resume files use a lightweight extension on top of standard markdown.

### Template Variables

Declare variables at the top of the file with `@KEY=value`. Use `{KEY}` anywhere in the document. Lines starting with `@` are stripped before rendering.

```markdown
@NAME=Jane Doe
@EMAIL=jane@example.com
@GITHUB=janedoe
@WEBSITE=https://janedoe.dev

# {NAME}

[{EMAIL}](mailto:{EMAIL}) · [github.com/{GITHUB}](https://github.com/{GITHUB})
```

### Section Structure

Standard markdown headings map to resume sections:

| Heading | Renders as            |
|---------|-----------------------|
| `# H1`  | Name (centred, large) |
| `## H2` | Section header        |
| `### H3`| Company / project row |
| `#### H4`| Role / subtitle row  |

Bullet lists (`-`) are the primary content format. HTML is allowed inline (e.g. `<span class="spacer"></span>` for flexbox spacing).

### Styling

Place these files in the same directory as your `resume.md`:

- **`resume.css`** — typography, layout, spacing
- **`settings.css`** — `@page` rules (margins, paper size)

The bundled `resume.css` uses [Computer Modern Serif](https://www.resume.lol/fonts) for a classic academic look. Swap it for any font you like.

---

## How It Works

```
resume.md ──fs.watch──► server.js ──SSE──► browser
              │                              │
              └──── POST /update ◄───────────┘
                    (editor save)
```

1. `server.js` watches `resume.md` with `fs.watch`
2. On change, it pushes a `data: reload` event via SSE
3. The browser reloads the preview iframe (`/preview`) — a self-contained HTML page with all CSS inlined
4. The editor panel stays in sync unless you have unsaved local changes

---

## API

The server exposes a small HTTP API useful for agent-driven updates:

| Method | Path       | Description                                        |
|--------|------------|----------------------------------------------------|
| `GET`  | `/`        | Main UI                                            |
| `GET`  | `/preview` | Standalone rendered resume (used by the iframe)   |
| `GET`  | `/source`  | Raw `resume.md` content                           |
| `POST` | `/update`  | Write new `resume.md` content (`text/plain` body) |
| `GET`  | `/events`  | SSE stream for live-reload events                 |

Example — update resume from the command line:

```bash
curl -X POST http://localhost:3456/update \
  -H "Content-Type: text/plain" \
  --data-binary @resume.md
```

---

## Stack

- **Next.js 15** — App Router, server route handlers for filesystem access
- **GSAP + ScrollTrigger** — preloader, hero reveal, scroll-zoom, horizontal features scroll
- **Lenis** — smooth scroll, synced with GSAP ticker
- **Three.js** — floating document particle scene in the hero
- **Tailwind CSS** — layout and utilities
- **Cormorant Garamond** — display typeface (via `next/font`)

## Project Structure

```
resume-builder/
├── app/
│   ├── page.tsx            # Landing page
│   ├── editor/page.tsx     # Editor
│   ├── preview/route.ts    # Standalone resume HTML (iframe src)
│   └── api/
│       ├── source/         # GET  — read resume.md
│       ├── update/         # POST — write resume.md
│       └── events/         # GET  — SSE live-reload stream
├── components/
│   ├── LandingPage.tsx     # Landing orchestrator
│   ├── Preloader.tsx       # Animated loading screen
│   ├── LenisProvider.tsx   # Smooth scroll + GSAP sync
│   ├── ThreeHero.tsx       # Three.js floating documents + particles
│   ├── ScrollZoom.tsx      # clip-path scroll-zoom section
│   ├── FeaturesSection.tsx # Horizontal scroll feature cards
│   └── EditorPanel.tsx     # Split editor + preview UI
├── lib/
│   ├── resume-parser.ts    # @VAR and {KEY} template substitution
│   └── watcher.ts          # fs.watch singleton for SSE broadcasts
├── server.js               # Lightweight Express alternative
├── resume.md               # Your resume
├── resume.css              # Resume typography
└── settings.css            # @page print settings
```

---

## Keyboard Shortcuts

| Shortcut      | Action               |
|---------------|----------------------|
| ⌘S / Ctrl+S   | Save editor changes  |
| ⌘K / Ctrl+K   | Toggle source panel  |

---

## License

MIT — see [LICENSE](LICENSE)
