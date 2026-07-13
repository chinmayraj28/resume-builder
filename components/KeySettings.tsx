'use client';

import { useEffect, useState, useCallback } from 'react';

interface ProviderInfo {
  id: string;
  label: string;
  defaultModel: string;
  models: string[];
  keyHint: string;
  keyUrl: string;
}

interface KeyStatus {
  configured: boolean;
  provider?: string;
  model?: string;
  last4?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: (status: KeyStatus) => void;
}

export default function KeySettings({ open, onClose, onSaved }: Props) {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [status, setStatus] = useState<KeyStatus>({ configured: false });
  const [provider, setProvider] = useState<string>('openai');
  const [model, setModel] = useState<string>('');
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const current = providers.find((p) => p.id === provider);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/keys');
      const data = await res.json();
      setProviders(data.providers ?? []);
      setStatus(data.status ?? { configured: false });
      const initial = data.status?.provider ?? data.providers?.[0]?.id ?? 'openai';
      setProvider(initial);
      setModel(data.status?.model ?? data.providers?.find((p: ProviderInfo) => p.id === initial)?.defaultModel ?? '');
    } catch {
      setError('Could not load provider settings.');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setError(null);
      setApiKey('');
      load();
    }
  }, [open, load]);

  // Reset model to the provider's default when the provider changes.
  const pickProvider = (id: string) => {
    setProvider(id);
    const p = providers.find((x) => x.id === id);
    setModel(p?.defaultModel ?? '');
    setError(null);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: apiKey.trim(), model }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Failed to save key.');
        return;
      }
      setStatus(data.status);
      setApiKey('');
      onSaved?.(data.status);
      onClose();
    } catch {
      setError('Network error while saving.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await fetch('/api/keys', { method: 'DELETE' });
      setStatus({ configured: false });
      setApiKey('');
    } catch {
      /* ignore */
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="rounded-2xl w-full max-w-md mx-4 overflow-hidden"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: '0 24px 60px rgba(0,0,0,0.5)' }}
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-5" style={{ height: 52, borderBottom: '1px solid var(--border)' }}>
          <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>AI Provider</span>
          <div className="flex-1" />
          {status.configured && (
            <span className="text-xs px-2 py-0.5 rounded-full" style={{ fontFamily: 'var(--font-mono)', color: 'var(--green)', background: 'color-mix(in srgb, var(--green) 14%, transparent)' }}>
              connected · ••••{status.last4}
            </span>
          )}
          <button onClick={onClose} className="text-xs px-2 py-1 rounded" style={{ color: 'var(--muted)', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 flex flex-col gap-4">
          <p className="text-xs" style={{ color: 'var(--text-2)', lineHeight: 1.6 }}>
            Bring your own key. It&apos;s encrypted at rest on this machine and never leaves it except to call your chosen provider.
          </p>

          {/* Provider picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>Provider</label>
            <div className="flex gap-1.5 flex-wrap">
              {providers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => pickProvider(p.id)}
                  className="text-xs px-3 py-1.5 rounded-lg transition-colors"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    background: provider === p.id ? 'var(--accent-glow)' : 'var(--surface-2)',
                    border: `1px solid ${provider === p.id ? 'rgba(79,118,246,0.35)' : 'var(--border-2)'}`,
                    color: provider === p.id ? 'var(--accent-2)' : 'var(--text-2)',
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Model picker */}
          {current && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="text-sm px-3 py-2 rounded-lg outline-none"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}
              >
                {(current.models.includes(model) ? current.models : [model, ...current.models].filter(Boolean)).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}

          {/* API key */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              API Key
              {current && (
                <a href={current.keyUrl} target="_blank" rel="noreferrer" className="ml-2" style={{ color: 'var(--accent-2)', textDecoration: 'underline' }}>
                  get one ↗
                </a>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={status.configured ? 'Enter a new key to replace' : (current?.keyHint ?? 'Paste your key')}
              autoComplete="off"
              className="text-sm px-3 py-2 rounded-lg outline-none"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}
            />
          </div>

          {error && (
            <div className="text-xs px-3 py-2 rounded-lg" style={{ color: 'var(--red)', background: 'color-mix(in srgb, var(--red) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--red) 25%, transparent)', lineHeight: 1.5 }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 px-5 py-3" style={{ borderTop: '1px solid var(--border)' }}>
          {status.configured && (
            <button onClick={remove} disabled={saving} className="text-xs px-3 py-1.5 rounded-lg"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--red)', background: 'transparent', border: '1px solid color-mix(in srgb, var(--red) 30%, transparent)', cursor: saving ? 'default' : 'pointer' }}>
              Remove
            </button>
          )}
          <div className="flex-1" />
          <button onClick={onClose} className="text-xs px-3 py-1.5 rounded-lg"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)', background: 'var(--surface-2)', border: '1px solid var(--border-2)', cursor: 'pointer' }}>
            Cancel
          </button>
          <button onClick={save} disabled={saving || !apiKey.trim() || !loaded} className="text-xs px-4 py-1.5 rounded-lg"
            style={{ fontFamily: 'var(--font-mono)', color: '#fff', background: saving || !apiKey.trim() ? 'var(--surface-3)' : 'var(--accent)', border: '1px solid var(--accent)', cursor: saving || !apiKey.trim() ? 'default' : 'pointer' }}>
            {saving ? 'Validating…' : 'Save & validate'}
          </button>
        </div>
      </div>
    </div>
  );
}
