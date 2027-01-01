import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CUSTOM_PRESETS } from '../data/wordLists';

interface CustomTextModalProps {
  initialText: string;
  onSave: (text: string) => void;
  onClose: () => void;
}

export function CustomTextModal({ initialText, onSave, onClose }: CustomTextModalProps) {
  const [text, setText] = useState(initialText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const handleSubmit = () => {
    const cleaned = text.trim().replace(/\s+/g, ' ');
    if (!cleaned) return;
    onSave(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom text"
    >
      <div
        className="modal-backdrop-anim absolute inset-0 bg-[var(--tt-scrim)] backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="modal-card-anim relative z-10 w-full max-w-[640px] rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] p-6 shadow-[0_24px_70px_var(--tt-shadow)] flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-base font-semibold tracking-tight text-[var(--tt-text)]">
              Custom passage
            </h2>
            <p className="text-xs text-[var(--tt-sub)]">
              Paste prose, notes, or code to practice in your own rhythm.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom text dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CUSTOM_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setText(preset.text)}
              className="px-2.5 py-1 rounded-md text-xs bg-[var(--tt-on)] hover:bg-[var(--tt-on-2)] text-[var(--tt-dim)] hover:text-[var(--tt-text)] transition-colors cursor-pointer"
            >
              {preset.title}
            </button>
          ))}
        </div>

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
          rows={6}
          placeholder="Paste or type any passage here..."
          className="tt-scroll w-full rounded-xl border border-[var(--tt-border)] bg-[var(--tt-panel)] p-4 text-sm font-typing leading-relaxed text-[var(--tt-text)] placeholder:text-[var(--tt-sub)] focus:border-[var(--tt-main)] focus:outline-none resize-y"
        />

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[var(--tt-sub)] font-typing tabular-nums">
            {wordCount} {wordCount === 1 ? 'word' : 'words'} · ⌘↵ to start
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-lg hover:bg-[var(--tt-on)] text-[var(--tt-dim)] hover:text-[var(--tt-text)] text-xs font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={wordCount === 0}
              onClick={handleSubmit}
              className="h-9 px-4 rounded-lg bg-[var(--tt-main)] text-white text-xs font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer"
            >
              Use passage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
