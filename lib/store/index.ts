import { APP_MODE } from '../config';
import { FilesystemDataStore } from './fs';
import type { DataStore } from './types';

export type { DataStore, FileKey, ResumeRecord, ChatMessage, ContentBundle } from './types';

let store: DataStore | null = null;

// Single entry point for all persistence. Swap the impl by APP_MODE; callers never
// know whether they're hitting disk (solo) or a userId-scoped database (saas).
export function getDataStore(): DataStore {
  if (store) return store;
  if (APP_MODE === 'hosted') {
    // Lazy require so solo builds never load the Postgres/auth graph.
    const { PostgresDataStore } = require('./postgres') as typeof import('./postgres');
    store = new PostgresDataStore();
  } else {
    store = new FilesystemDataStore();
  }
  return store;
}
