/**
 * resume-builder — live markdown resume previewer
 * Usage: node server.js [path/to/resume.md]
 * Env:   PORT=3456  RESUME_FILE=./resume.md
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const app = express();
const PORT = process.env.PORT || 3456;

const RESUME_PATH = path.resolve(
  process.argv[2] || process.env.RESUME_FILE || path.join(__dirname, 'resume.md')
);
const BASE_DIR = path.dirname(RESUME_PATH);
const RESUME_CSS_PATH = path.join(BASE_DIR, 'resume.css');
const SETTINGS_CSS_PATH = path.join(BASE_DIR, 'settings.css');
const FILENAME = path.basename(RESUME_PATH);

app.use(express.text({ type: 'text/plain', limit: '2mb' }));

// Parse @KEY=value directives and {KEY} substitutions from markdown
function parseResume(content) {
  const vars = {};
  const lines = [];
  for (const line of content.split('\n')) {
    const m = line.match(/^@(\w+)=(.*)$/);
    if (m) vars[m[1]] = m[2];
    else lines.push(line);
  }
  let md = lines.join('\n');
  for (const [k, v] of Object.entries(vars)) {
    md = md.split('{' + k + '}').join(v);
  }
  return { vars, html: marked.parse(md) };
}

function readFile(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

// SSE live-reload
const clients = new Set();

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write(': connected\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

function broadcast() {
  for (const c of clients) c.write('data: reload\n\n');
}

fs.watch(RESUME_PATH, () => broadcast());
if (fs.existsSync(RESUME_CSS_PATH)) fs.watch(RESUME_CSS_PATH, () => broadcast());

// Standalone resume HTML rendered inside the iframe
app.get('/preview', (req, res) => {
  if (!fs.existsSync(RESUME_PATH)) {
    return res.status(404).send('<body style="font:14px sans-serif;padding:2rem;color:#c00">resume.md not found: ' + RESUME_PATH + '</body>');
  }
  const { html } = parseResume(readFile(RESUME_PATH));
  const resumeCss = readFile(RESUME_CSS_PATH);
  const settingsCss = readFile(SETTINGS_CSS_PATH);
  res.type('text/html').send(`<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<style>${settingsCss}</style>
<style>${resumeCss}</style>
</head><body>${html}</body></html>`);
});

// Raw source
app.get('/source', (req, res) => {
  res.type('text/plain').send(readFile(RESUME_PATH));
});

// Write source
app.post('/update', (req, res) => {
  const body = typeof req.body === 'string' ? req.body : '';
  if (!body) return res.status(400).json({ error: 'empty body' });
  try {
    fs.writeFileSync(RESUME_PATH, body, 'utf8');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Main UI
app.get('/', (req, res) => {
  res.type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Resume Preview — ${FILENAME}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root {
  --bg: #0a0a0a;
  --surface: #111;
  --surface2: #161616;
  --border: #1f1f1f;
  --border2: #2a2a2a;
  --text: #e2e2e2;
  --muted: #555;
  --muted2: #888;
  --accent: #3b82f6;
  --accent-dim: rgba(59,130,246,0.15);
  --green: #22c55e;
  --amber: #f59e0b;
  --red: #ef4444;
  --mono: "SF Mono", "Fira Code", "Cascadia Code", "JetBrains Mono", monospace;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html, body { height: 100%; background: var(--bg); color: var(--text); font-family: var(--sans); overflow: hidden; }

/* ── Toolbar ─────────────────────────────────────────── */
#toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 46px;
  padding: 0 14px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
  position: relative;
  z-index: 10;
}

.tb-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 4px;
}

.tb-logo svg { opacity: 0.9; }

.tb-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
}

.tb-sep {
  width: 1px;
  height: 20px;
  background: var(--border2);
  margin: 0 6px;
  flex-shrink: 0;
}

.tb-file {
  font-size: 12px;
  color: var(--muted2);
  font-family: var(--mono);
  white-space: nowrap;
}

.tb-spacer { flex: 1; }

.live-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  padding: 0 4px;
}

.live-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--green);
  flex-shrink: 0;
  animation: livepulse 2.4s ease-in-out infinite;
}

@keyframes livepulse {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(34,197,94,0.4); }
  50% { opacity: 0.6; box-shadow: 0 0 0 4px rgba(34,197,94,0); }
}

/* Zoom controls */
.zoom-group {
  display: flex;
  align-items: center;
  gap: 2px;
  background: var(--bg);
  border: 1px solid var(--border2);
  border-radius: 6px;
  padding: 2px;
  margin: 0 4px;
}

.zoom-btn {
  background: transparent;
  border: none;
  color: var(--muted2);
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  font-family: var(--mono);
  transition: background 0.1s, color 0.1s;
  white-space: nowrap;
}

.zoom-btn:hover { background: var(--surface2); color: var(--text); }
.zoom-btn.active { background: var(--accent-dim); color: var(--accent); font-weight: 600; }

#zoom-display {
  font-size: 11px;
  color: var(--muted2);
  font-family: var(--mono);
  min-width: 36px;
  text-align: center;
  padding: 3px 6px;
}

/* Toolbar buttons */
.tb-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  background: var(--surface2);
  border: 1px solid var(--border2);
  color: var(--muted2);
  padding: 4px 11px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-family: var(--sans);
  transition: background 0.12s, color 0.12s, border-color 0.12s;
  white-space: nowrap;
  flex-shrink: 0;
}

.tb-btn:hover { background: #1e1e1e; color: var(--text); border-color: #3a3a3a; }

.tb-btn.active {
  background: var(--accent-dim);
  border-color: rgba(59,130,246,0.3);
  color: var(--accent);
}

.kb {
  font-size: 10px;
  color: var(--muted);
  font-family: var(--mono);
  opacity: 0.7;
}

/* ── App body ─────────────────────────────────────────── */
#app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

#body {
  display: flex;
  flex: 1;
  overflow: hidden;
  position: relative;
}

/* ── Source panel ─────────────────────────────────────── */
#source-panel {
  width: 370px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-right: 1px solid var(--border);
  overflow: hidden;
  transition: width 0.22s ease, opacity 0.22s ease;
  flex-shrink: 0;
}

#source-panel.collapsed { width: 0; opacity: 0; border: none; }

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.panel-title {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--muted);
  font-family: var(--mono);
}

#modified-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: var(--amber);
  display: none;
  flex-shrink: 0;
}

#modified-dot.show { display: block; }

#editor {
  flex: 1;
  background: var(--surface);
  color: #c9d1d9;
  border: none;
  outline: none;
  padding: 14px 16px;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.7;
  resize: none;
  overflow-y: auto;
  tab-size: 2;
}

#editor::selection { background: rgba(59,130,246,0.25); }

#save-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
  flex-shrink: 0;
  background: var(--bg);
}

#save-btn {
  background: #14532d;
  border: 1px solid #166534;
  color: #86efac;
  padding: 5px 14px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 11.5px;
  font-weight: 600;
  font-family: var(--sans);
  transition: background 0.12s;
  flex-shrink: 0;
}

#save-btn:hover:not(:disabled) { background: #166534; }
#save-btn:disabled { background: #1a1a1a; border-color: var(--border2); color: var(--muted); cursor: default; }

#save-msg {
  font-size: 11px;
  color: var(--muted);
  flex: 1;
}

.save-hint {
  font-size: 10px;
  color: var(--muted);
  font-family: var(--mono);
  opacity: 0.6;
  flex-shrink: 0;
}

/* ── Preview ─────────────────────────────────────────── */
#preview-area {
  flex: 1;
  overflow: auto;
  background: #1a1a1a;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 40px 32px;
  position: relative;
}

#preview-host {
  transform-origin: top center;
  transition: transform 0.18s ease;
  flex-shrink: 0;
}

#preview-frame {
  display: block;
  border: none;
  background: white;
  width: 8.5in;
  box-shadow: 0 4px 6px -1px rgba(0,0,0,0.4), 0 20px 60px rgba(0,0,0,0.6);
}

/* Reload flash overlay */
#reload-flash {
  position: absolute;
  inset: 0;
  background: rgba(59,130,246,0.06);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.3s ease;
}

#reload-flash.flash { opacity: 1; }

/* ── Print ───────────────────────────────────────────── */
@media print {
  body { background: white !important; }
  #toolbar, #source-panel { display: none !important; }
  #preview-area { padding: 0 !important; background: white !important; }
  #preview-host { transform: none !important; }
  #preview-frame { box-shadow: none !important; }
}
</style>
</head>
<body>
<div id="app">

  <!-- Toolbar -->
  <div id="toolbar">
    <div class="tb-logo">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
        <polyline points="10 9 9 9 8 9"/>
      </svg>
      <span class="tb-name">resume-builder</span>
    </div>

    <div class="tb-sep"></div>
    <span class="tb-file">${FILENAME}</span>
    <div class="tb-spacer"></div>

    <span class="live-badge"><span class="live-dot"></span>Live</span>

    <div class="tb-sep"></div>

    <!-- Zoom controls -->
    <div class="zoom-group">
      <button class="zoom-btn" data-zoom="0.5">50%</button>
      <button class="zoom-btn" data-zoom="0.75">75%</button>
      <button class="zoom-btn active" data-zoom="1">100%</button>
      <button class="zoom-btn" data-zoom="1.25">125%</button>
      <button class="zoom-btn" id="zoom-fit">Fit</button>
    </div>

    <div class="tb-sep"></div>

    <button class="tb-btn active" id="btn-source">
      Source <span class="kb">⌘K</span>
    </button>
    <button class="tb-btn" id="btn-print">
      Print / PDF <span class="kb">⌘P</span>
    </button>
  </div>

  <!-- Body -->
  <div id="body">

    <!-- Source editor -->
    <div id="source-panel" id="source-panel">
      <div class="panel-header">
        <span class="panel-title">resume.md</span>
        <span id="modified-dot" title="Unsaved changes"></span>
      </div>
      <textarea id="editor" spellcheck="false" autocomplete="off" autocorrect="off"></textarea>
      <div id="save-bar">
        <button id="save-btn" disabled>Save</button>
        <span id="save-msg">No changes</span>
        <span class="save-hint">⌘S</span>
      </div>
    </div>

    <!-- Preview iframe -->
    <div id="preview-area">
      <div id="preview-host">
        <iframe id="preview-frame" src="/preview" title="Resume preview" scrolling="no"></iframe>
      </div>
      <div id="reload-flash"></div>
    </div>

  </div>
</div>

<script>
(function() {
  const editor   = document.getElementById('editor');
  const saveBtn  = document.getElementById('save-btn');
  const saveMsg  = document.getElementById('save-msg');
  const modDot   = document.getElementById('modified-dot');
  const frame    = document.getElementById('preview-frame');
  const host     = document.getElementById('preview-host');
  const flash    = document.getElementById('reload-flash');
  const isMac    = navigator.platform.toUpperCase().includes('MAC');

  let original = '';
  let currentZoom = 1;

  // ── Load source ──────────────────────────────────────
  fetch('/source').then(r => r.text()).then(t => {
    editor.value = original = t;
  });

  // ── Dirty tracking ───────────────────────────────────
  function setDirty(dirty) {
    saveBtn.disabled = !dirty;
    modDot.classList.toggle('show', dirty);
    saveMsg.textContent = dirty ? 'Unsaved changes' : 'No changes';
    saveMsg.style.color = dirty ? 'var(--amber)' : 'var(--muted)';
  }

  editor.addEventListener('input', () => {
    setDirty(editor.value !== original);
  });

  // ── Save ─────────────────────────────────────────────
  async function save() {
    if (saveBtn.disabled) return;
    saveBtn.disabled = true;
    saveMsg.textContent = 'Saving…';
    saveMsg.style.color = 'var(--muted)';
    try {
      const r = await fetch('/update', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: editor.value
      });
      const j = await r.json();
      if (j.ok) {
        original = editor.value;
        modDot.classList.remove('show');
        saveMsg.textContent = 'Saved';
        saveMsg.style.color = 'var(--green)';
        setTimeout(() => { saveMsg.textContent = 'No changes'; saveMsg.style.color = 'var(--muted)'; }, 1800);
      } else {
        throw new Error(j.error || 'unknown error');
      }
    } catch(e) {
      saveMsg.textContent = 'Error: ' + e.message;
      saveMsg.style.color = 'var(--red)';
      saveBtn.disabled = false;
    }
  }

  saveBtn.addEventListener('click', save);

  // ── Keyboard shortcuts ───────────────────────────────
  document.addEventListener('keydown', e => {
    const mod = isMac ? e.metaKey : e.ctrlKey;
    if (mod && e.key === 's') { e.preventDefault(); save(); }
    if (mod && e.key === 'k') { e.preventDefault(); toggleSource(); }
  });

  // ── Source panel toggle ──────────────────────────────
  function toggleSource() {
    const panel = document.getElementById('source-panel');
    const btn   = document.getElementById('btn-source');
    panel.classList.toggle('collapsed');
    btn.classList.toggle('active');
  }

  document.getElementById('btn-source').addEventListener('click', toggleSource);

  // ── Print ────────────────────────────────────────────
  document.getElementById('btn-print').addEventListener('click', () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
  });

  // ── Iframe auto-height ───────────────────────────────
  function fitFrameHeight() {
    try {
      const doc = frame.contentDocument;
      if (!doc || !doc.body) return;
      const h = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight, 1056);
      frame.style.height = h + 'px';
      applyZoom(currentZoom);
    } catch(_) {}
  }

  frame.addEventListener('load', fitFrameHeight);

  // ── Zoom ─────────────────────────────────────────────
  function applyZoom(z) {
    currentZoom = z;
    host.style.transform = 'scale(' + z + ')';
    // Adjust host wrapper dimensions so scroll area is correct
    const pw = 8.5 * 96; // 8.5in in px
    const ph = parseFloat(frame.style.height) || (11 * 96);
    host.style.width  = (pw * z) + 'px';
    host.style.height = (ph * z) + 'px';
    host.style.transformOrigin = 'top left';
    // Centre in preview-area
    const area = document.getElementById('preview-area');
    const areaW = area.clientWidth;
    const scaledW = pw * z;
    const leftPad = Math.max(32, (areaW - scaledW) / 2);
    area.style.paddingLeft  = leftPad + 'px';
    area.style.paddingRight = leftPad + 'px';
    // Update buttons
    document.querySelectorAll('.zoom-btn[data-zoom]').forEach(b => {
      b.classList.toggle('active', parseFloat(b.dataset.zoom) === z);
    });
  }

  document.querySelectorAll('.zoom-btn[data-zoom]').forEach(btn => {
    btn.addEventListener('click', () => applyZoom(parseFloat(btn.dataset.zoom)));
  });

  document.getElementById('zoom-fit').addEventListener('click', () => {
    const area = document.getElementById('preview-area');
    const avail = area.clientWidth - 64;
    const pw = 8.5 * 96;
    const z = Math.min(1.25, Math.max(0.3, avail / pw));
    applyZoom(Math.round(z * 100) / 100);
    document.querySelectorAll('.zoom-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('zoom-fit').classList.add('active');
  });

  // ── SSE live-reload ───────────────────────────────────
  let reloadTimeout = null;

  const es = new EventSource('/events');
  es.onmessage = async () => {
    // Flash indicator
    flash.classList.add('flash');
    clearTimeout(reloadTimeout);
    reloadTimeout = setTimeout(() => flash.classList.remove('flash'), 350);

    // Reload preview iframe
    frame.src = '/preview?' + Date.now();

    // Sync editor only if no unsaved changes
    if (saveBtn.disabled) {
      const src = await fetch('/source').then(r => r.text());
      editor.value = original = src;
      setDirty(false);
    }
  };

  es.onerror = () => {
    // Reconnects automatically; update live dot to indicate disconnected
    document.querySelector('.live-dot').style.background = 'var(--muted)';
    document.querySelector('.live-dot').style.animation = 'none';
  };

  es.onopen = () => {
    document.querySelector('.live-dot').style.background = '';
    document.querySelector('.live-dot').style.animation = '';
  };

})();
</script>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log('');
  console.log('  resume-builder');
  console.log('  ──────────────────────────────');
  console.log('  Preview  →  http://localhost:' + PORT);
  console.log('  File     →  ' + RESUME_PATH);
  console.log('  Watching for changes…');
  console.log('');
});
