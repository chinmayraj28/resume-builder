# resume-builder

> Live markdown resume previewer with hot-reload, zoom controls, and one-click PDF export.

![Preview](https://raw.githubusercontent.com/chinmayraj28/resume-builder/main/preview.png)

Built for a single purpose: keep a markdown resume in sync with a pixel-perfect preview so an AI agent (or you) can make precise edits and immediately see the result.

---

## Features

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
npm run preview
# open http://localhost:3456
```

---

## Usage

```
node server.js [path/to/resume.md]
```

| Environment variable | Default       | Description                  |
|----------------------|---------------|------------------------------|
| `PORT`               | `3456`        | Port to listen on            |
| `RESUME_FILE`        | `./resume.md` | Path to your markdown resume |

Examples:

```bash
# Use a different file
node server.js ~/Documents/my-resume.md

# Use a custom port
PORT=8080 npm run preview

# Both
PORT=8080 RESUME_FILE=~/resume.md node server.js
```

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

## Project Structure

```
resume-builder/
├── server.js        # Express server + previewer UI
├── resume.md        # Your resume (markdown + @variables)
├── resume.css       # Resume typography & layout
├── settings.css     # @page print settings
└── package.json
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
