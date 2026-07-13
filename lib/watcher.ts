import fs from 'fs';
import path from 'path';

export const RESUMES_DIR   = path.join(process.cwd(), 'resumes');
// Legacy paths kept for backward compat with server.js
export const RESUME_PATH         = path.join(process.cwd(), 'resume.md');
export const CSS_PATH             = path.join(process.cwd(), 'resume.css');
export const SETTINGS_CSS_PATH    = path.join(process.cwd(), 'settings.css');

interface WatcherState {
  // resumeId → set of SSE controllers
  clients: Map<string, Set<ReadableStreamDefaultController>>;
  initialized: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __resumeWatcher: WatcherState | undefined;
}

function getState(): WatcherState {
  if (!global.__resumeWatcher) {
    global.__resumeWatcher = { clients: new Map(), initialized: false };
  }

  const state = global.__resumeWatcher;

  if (!state.initialized) {
    state.initialized = true;
    const encoder = new TextEncoder();

    const broadcast = (resumeId: string) => {
      const set = state.clients.get(resumeId);
      if (!set?.size) return;
      for (const ctrl of set) {
        try {
          ctrl.enqueue(encoder.encode('data: reload\n\n'));
        } catch {
          set.delete(ctrl);
        }
      }
    };

    // Watch resumes/ dir recursively: filename looks like "default/resume.md"
    fs.mkdirSync(RESUMES_DIR, { recursive: true });
    try {
      fs.watch(RESUMES_DIR, { recursive: true }, (_, filename) => {
        if (!filename) return;
        const parts = filename.split(/[\\/]/);
        if (parts[0]) broadcast(parts[0]);
      });
    } catch { /* ignore */ }
  }

  return state;
}

export function addSSEClient(resumeId: string, ctrl: ReadableStreamDefaultController): void {
  const state = getState();
  if (!state.clients.has(resumeId)) state.clients.set(resumeId, new Set());
  state.clients.get(resumeId)!.add(ctrl);
}

export function removeSSEClient(resumeId: string, ctrl: ReadableStreamDefaultController): void {
  getState().clients.get(resumeId)?.delete(ctrl);
}
