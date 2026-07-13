import fs from 'fs';
import path from 'path';

export const RESUME_PATH = path.join(process.cwd(), 'resume.md');
export const CSS_PATH    = path.join(process.cwd(), 'resume.css');
export const SETTINGS_CSS_PATH = path.join(process.cwd(), 'settings.css');

interface WatcherState {
  controllers: Set<ReadableStreamDefaultController>;
  initialized: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __resumeWatcher: WatcherState | undefined;
}

function getState(): WatcherState {
  if (!global.__resumeWatcher) {
    const state: WatcherState = { controllers: new Set(), initialized: false };
    global.__resumeWatcher = state;
  }

  const state = global.__resumeWatcher;

  if (!state.initialized) {
    state.initialized = true;
    const encoder = new TextEncoder();

    const broadcast = () => {
      for (const ctrl of state.controllers) {
        try {
          ctrl.enqueue(encoder.encode('data: reload\n\n'));
        } catch {
          state.controllers.delete(ctrl);
        }
      }
    };

    try { fs.watch(RESUME_PATH, broadcast); } catch { /* file may not exist yet */ }
    try { fs.watch(CSS_PATH, broadcast); } catch { /* optional */ }
  }

  return state;
}

export function addSSEClient(ctrl: ReadableStreamDefaultController): void {
  getState().controllers.add(ctrl);
}

export function removeSSEClient(ctrl: ReadableStreamDefaultController): void {
  getState().controllers.delete(ctrl);
}
