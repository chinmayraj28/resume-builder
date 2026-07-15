import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogle } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';

// Every AI provider funnels through one code path (Vercel AI SDK), so adding a
// provider is just another entry here — the agent loop never changes.
export type ProviderId = 'openai' | 'anthropic' | 'google';

export interface ModelConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
}

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  defaultModel: string;
  models: string[];
  keyHint: string;
  keyUrl: string;
  // Loose sanity check on paste — real validation is a live test call in the key route.
  looksLikeKey: (key: string) => boolean;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4.1',
    models: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-5', 'o4-mini'],
    keyHint: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    looksLikeKey: (k) => k.startsWith('sk-') && k.length > 20,
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    defaultModel: 'claude-sonnet-5',
    models: ['claude-opus-4-8', 'claude-sonnet-5', 'claude-haiku-4-5'],
    keyHint: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    looksLikeKey: (k) => k.startsWith('sk-ant-') && k.length > 20,
  },
  google: {
    id: 'google',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    keyHint: 'AIza...',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    looksLikeKey: (k) => k.length > 20,
  },
};

export function isProviderId(v: unknown): v is ProviderId {
  return typeof v === 'string' && v in PROVIDERS;
}

export function defaultModelFor(provider: ProviderId): string {
  return PROVIDERS[provider].defaultModel;
}

// Build a per-request language model bound to the caller's own key. No env reads:
// the key comes from the KeyStore, so the same code serves solo and SaaS.
//
// SECURITY: every provider's create*() falls back to its own env var
// (OPENAI_API_KEY, etc.) when apiKey is empty/undefined. In a public deploy that
// would silently spend the operator's key on behalf of any user. Fail closed
// here so a caller's key is ALWAYS the one used — never the host environment's.
export function buildModel(cfg: ModelConfig): LanguageModel {
  if (!cfg.apiKey || !cfg.apiKey.trim()) {
    throw new Error('No API key provided. This app is bring-your-own-key — add your key in Settings.');
  }
  switch (cfg.provider) {
    case 'openai':
      return createOpenAI({ apiKey: cfg.apiKey })(cfg.model);
    case 'anthropic':
      return createAnthropic({ apiKey: cfg.apiKey })(cfg.model);
    case 'google':
      return createGoogle({ apiKey: cfg.apiKey })(cfg.model);
    default:
      throw new Error(`Unknown provider: ${(cfg as ModelConfig).provider}`);
  }
}
