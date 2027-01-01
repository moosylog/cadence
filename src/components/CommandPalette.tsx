import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

export interface PaletteCommand {
  group: string;
  label: string;
  active?: boolean;
  run: () => void;
}

interface CommandPaletteProps {
  commands: PaletteCommand[];
  onClose: () => void;
}

export function CommandPalette({ commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.group} ${c.label}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${selected}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const execute = (idx: number) => {
    const cmd = filtered[idx];
    if (!cmd) return;
    onClose();
    cmd.run();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center pt-[14vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="modal-backdrop-anim absolute inset-0 bg-[var(--tt-scrim)] backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="modal-card-anim relative z-10 w-full max-w-[560px] rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] overflow-hidden shadow-[0_24px_70px_var(--tt-shadow)] flex flex-col">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--tt-border)]">
          <Search className="w-4 h-4 text-[var(--tt-sub)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((s) => Math.min(s + 1, Math.max(0, filtered.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((s) => Math.max(s - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                execute(selected);
              }
            }}
            placeholder="Search boards, layouts, modes, or preferences..."
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-sm text-[var(--tt-text)] placeholder:text-[var(--tt-sub)] focus:outline-none font-sans"
          />
        </div>

        <div ref={listRef} className="tt-scroll max-h-[46vh] overflow-y-auto p-2 flex flex-col gap-0.5 font-typing">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--tt-sub)] font-sans">
              No matching commands found.
            </div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={`${cmd.group}-${cmd.label}`}
                type="button"
                data-idx={idx}
                onMouseEnter={() => setSelected(idx)}
                onClick={() => execute(idx)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                  idx === selected
                    ? 'bg-[var(--tt-on-2)] text-[var(--tt-text)]'
                    : 'text-[var(--tt-dim)] hover:bg-[var(--tt-on)]'
                }`}
              >
                <span className="text-[11px] font-sans text-[var(--tt-sub)] w-20 shrink-0 capitalize">
                  {cmd.group}
                </span>
                <span className="truncate">{cmd.label}</span>
                {cmd.active && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--tt-main)] shrink-0" aria-label="Active" />
                )}
              </button>
            ))
          )}
        </div>

        <div className="flex items-center gap-4 px-4 py-2.5 text-[11px] text-[var(--tt-sub)] border-t border-[var(--tt-border)] font-typing">
          <span>
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)]">↑↓</kbd>{' '}
            navigate
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)]">↵</kbd>{' '}
            select
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--tt-border)] bg-[var(--tt-on)] text-[var(--tt-dim)]">esc</kbd>{' '}
            close
          </span>
        </div>
      </div>
    </div>
  );
}
