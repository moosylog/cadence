import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CompiledBoard } from '../data/boards';
import {
  buildCadenceDeepLink,
  convertAtlasBoard,
  countOptionalAtlasAddons,
  fetchAtlasFromUrl,
  fetchAtlasIndex,
  getAtlasBoardApiUrl,
  getAtlasBoardName,
  getAtlasVariants,
  getDefaultVariantIndex,
  parseAtlasJsonInput,
  parseAtlasUrl,
  type AtlasBoardEntry,
  type AtlasIndexEntry,
  type CustomBoardDef,
} from '../utils/atlas';

interface AddBoardModalProps {
  customBoards: CompiledBoard[];
  customBoardDefs?: CustomBoardDef[];
  activeBoardId: string;
  palette: readonly string[];
  initialAtlasUrl?: string;
  initialCorsFallback?: { openUrl: string; boardId: string | null } | null;
  initialError?: string | null;
  onAddBoard: (def: CustomBoardDef) => void;
  onSelectBoard: (boardId: string) => void;
  onRenameBoard: (boardId: string, newLabel: string) => void;
  onRemoveBoard: (boardId: string) => void;
  onClose: () => void;
}

function MiniBoardPreview({ board, palette }: { board: CompiledBoard; palette: readonly string[] }) {
  const SCALE = 28;
  const PAD = 0.45;
  const [x0, y0, x1, y1] = board.bounds;
  const vbX = (x0 - PAD) * SCALE;
  const vbY = (y0 - PAD) * SCALE;
  const vbW = (x1 - x0 + PAD * 2) * SCALE;
  const vbH = (y1 - y0 + PAD * 2) * SCALE;

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="w-full h-auto max-h-[160px] select-none"
      role="img"
      aria-label={`Preview of ${board.label}`}
    >
      {board.addons.map((ad, i) => {
        const x = ad.x * SCALE;
        const y = ad.y * SCALE;
        const w = ad.w * SCALE;
        const h = ad.h * SCALE;
        const transform = ad.r ? `rotate(${ad.r} ${ad.rx * SCALE} ${ad.ry * SCALE})` : undefined;
        return ad.shape === 'circle' ? (
          <circle
            key={`a-${i}`}
            cx={x + w / 2}
            cy={y + h / 2}
            r={Math.min(w, h) / 2}
            transform={transform}
            fill="var(--tt-on)"
            stroke="var(--tt-border)"
            strokeWidth="1.2"
          />
        ) : (
          <rect
            key={`a-${i}`}
            x={x}
            y={y}
            width={w}
            height={h}
            rx={Math.min(w, h) * 0.25}
            transform={transform}
            fill="var(--tt-on)"
            stroke="var(--tt-border)"
            strokeWidth="1.2"
          />
        );
      })}
      {board.keys.map((k) => {
        const gap = 0.1;
        const x = (k.x + gap / 2) * SCALE;
        const y = (k.y + gap / 2) * SCALE;
        const w = (k.w - gap) * SCALE;
        const h = (k.h - gap) * SCALE;
        const transform = k.r ? `rotate(${k.r} ${k.rx * SCALE} ${k.ry * SCALE})` : undefined;
        const color = palette[k.finger] || 'var(--tt-sub)';
        const isAlpha = k.alphaRow >= 0 && k.alphaCol >= 0;
        return (
          <rect
            key={k.idx}
            x={x}
            y={y}
            width={w}
            height={h}
            rx={4}
            transform={transform}
            fill={`color-mix(in srgb, ${color} ${isAlpha ? '24%' : '12%'}, var(--tt-panel))`}
            stroke={`color-mix(in srgb, ${color} ${isAlpha ? '65%' : '32%'}, var(--tt-border))`}
            strokeWidth={isAlpha ? 1.1 : 0.9}
          />
        );
      })}
    </svg>
  );
}

export function AddBoardModal({
  customBoards,
  customBoardDefs,
  activeBoardId,
  palette,
  initialAtlasUrl,
  initialCorsFallback,
  initialError,
  onAddBoard,
  onSelectBoard,
  onRenameBoard,
  onRemoveBoard,
  onClose,
}: AddBoardModalProps) {
  const [urlInput, setUrlInput] = useState(initialAtlasUrl || '');
  const [jsonInput, setJsonInput] = useState('');
  const [sourceUrl, setSourceUrl] = useState<string | undefined>(initialAtlasUrl);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);
  const [corsFallback, setCorsFallback] = useState<{ openUrl: string; boardId: string | null } | null>(
    initialCorsFallback ?? null,
  );

  const [parsedBoards, setParsedBoards] = useState<AtlasBoardEntry[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [variantIdx, setVariantIdx] = useState(0);
  const [packSearch, setPackSearch] = useState('');
  const [includeOptionalAddons, setIncludeOptionalAddons] = useState(false);
  const [nameOverride, setNameOverride] = useState('');

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [atlasIndex, setAtlasIndex] = useState<AtlasIndexEntry[] | null>(null);
  const [atlasIndexLoading, setAtlasIndexLoading] = useState(true);
  const [browseQuery, setBrowseQuery] = useState('');
  const [splitOnly, setSplitOnly] = useState(true);
  const [loadingBoardId, setLoadingBoardId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchAtlasIndex()
      .then((list) => {
        if (!active) return;
        setAtlasIndex(list);
        setAtlasIndexLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAtlasIndex(null);
        setAtlasIndexLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (renamingId) {
          setRenamingId(null);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, renamingId]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const defById = useMemo(() => {
    const map = new Map<string, CustomBoardDef>();
    for (const d of customBoardDefs || []) map.set(d.id, d);
    return map;
  }, [customBoardDefs]);

  const parsedUrlInfo = useMemo(() => parseAtlasUrl(urlInput), [urlInput]);

  const applyParsedBoards = (
    boards: AtlasBoardEntry[],
    preferredId?: string | null,
    originUrl?: string,
  ) => {
    setParsedBoards(boards);
    setSourceUrl(originUrl);
    setPackSearch('');
    setErrorMsg(null);
    setNameOverride('');
    let idx = 0;
    if (preferredId) {
      const lower = preferredId.toLowerCase();
      const found = boards.findIndex((b) => (b.id || '').toLowerCase() === lower);
      if (found >= 0) idx = found;
    }
    setSelectedIdx(idx);
    setVariantIdx(boards[idx] ? getDefaultVariantIndex(boards[idx]) : 0);
  };

  const handleFetchUrl = async () => {
    if (!urlInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setCorsFallback(null);
    const res = await fetchAtlasFromUrl(urlInput);
    setLoading(false);
    if (res.ok) {
      applyParsedBoards(res.boards, res.preferredBoardId, parseAtlasUrl(urlInput)?.atlasOpenUrl);
      return;
    }
    if (res.kind === 'cors') {
      setCorsFallback({ openUrl: res.atlasOpenUrl, boardId: res.boardId });
    }
    setErrorMsg(res.message);
  };

  const handleJsonChange = (text: string) => {
    setJsonInput(text);
    setCorsFallback(null);
    if (!text.trim()) {
      setParsedBoards([]);
      setErrorMsg(null);
      setNameOverride('');
      return;
    }
    const { boards, error } = parseAtlasJsonInput(text);
    if (error || boards.length === 0) {
      setParsedBoards([]);
      setErrorMsg(error || 'Could not parse Atlas JSON.');
      setNameOverride('');
      return;
    }
    applyParsedBoards(boards, parsedUrlInfo?.boardId ?? null, parsedUrlInfo?.atlasOpenUrl);
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      handleJsonChange(content);
    };
    reader.readAsText(file);
  };

  const filteredPack = useMemo(() => {
    const q = packSearch.trim().toLowerCase();
    return parsedBoards
      .map((b, idx) => ({ b, idx }))
      .filter(({ b }) => {
        if (!q) return true;
        const name = getAtlasBoardName(b).toLowerCase();
        const id = (b.id || '').toLowerCase();
        const vendor = (b.identity?.vendor || '').toLowerCase();
        return name.includes(q) || id.includes(q) || vendor.includes(q);
      })
      .slice(0, 60);
  }, [parsedBoards, packSearch]);

  const activeEntry = parsedBoards[selectedIdx];
  const variants = useMemo(
    () => (activeEntry ? getAtlasVariants(activeEntry) : []),
    [activeEntry],
  );
  const optionalAddonsCount = useMemo(
    () => (activeEntry ? countOptionalAtlasAddons(activeEntry) : 0),
    [activeEntry],
  );
  const converted = useMemo(() => {
    if (!activeEntry) return null;
    return convertAtlasBoard(activeEntry, variantIdx, sourceUrl, { includeOptionalAddons });
  }, [activeEntry, variantIdx, sourceUrl, includeOptionalAddons]);

  const canAdd = Boolean(converted && !('error' in converted));
  const alreadySaved =
    canAdd && converted && !('error' in converted)
      ? customBoards.some((b) => b.id === converted.def.id)
      : false;

  const handleCommit = () => {
    if (!converted || 'error' in converted) return;
    const customName = nameOverride.trim();
    const def: CustomBoardDef = customName
      ? { ...converted.def, label: customName, shortLabel: customName }
      : converted.def;
    onAddBoard(def);
    onClose();
  };

  const startRename = (board: CompiledBoard) => {
    setRenamingId(board.id);
    setRenameDraft(board.label);
  };

  const commitRename = () => {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) onRenameBoard(renamingId, trimmed);
    setRenamingId(null);
  };

  const filteredAtlasIndex = useMemo(() => {
    if (!atlasIndex) return [];
    const q = browseQuery.trim().toLowerCase();
    return atlasIndex
      .filter((item) => {
        if (splitOnly && item.identity?.type !== 'split') return false;
        if (!q) return true;
        const name = (item.identity?.name || '').toLowerCase();
        const vendor = (item.identity?.vendor || '').toLowerCase();
        const id = item.id.toLowerCase();
        const aliases = (item.identity?.aliases || []).some((a) => a.toLowerCase().includes(q));
        return name.includes(q) || id.includes(q) || vendor.includes(q) || aliases;
      })
      .slice(0, 60);
  }, [atlasIndex, browseQuery, splitOnly]);

  const handlePickFromAtlas = async (item: AtlasIndexEntry) => {
    const apiUrl = getAtlasBoardApiUrl(item.id);
    setLoadingBoardId(item.id);
    setErrorMsg(null);
    setCorsFallback(null);
    setUrlInput(apiUrl);
    const res = await fetchAtlasFromUrl(apiUrl);
    setLoadingBoardId(null);
    if (res.ok) {
      applyParsedBoards(res.boards, item.id, `https://atlas.moosylog.workers.dev/#${encodeURIComponent(item.id)}`);
      return;
    }
    if (res.kind === 'cors') {
      setCorsFallback({ openUrl: res.atlasOpenUrl, boardId: res.boardId });
    }
    setErrorMsg(res.message);
  };

  const handleCopyLink = async (board: CompiledBoard) => {
    const meta = defById.get(board.id);
    const slug = meta?.sourceId || board.id.replace(/^atlas:/, '');
    const link = buildCadenceDeepLink(slug);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(board.id);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add custom keyboard from Atlas"
    >
      <div
        className="modal-backdrop-anim absolute inset-0 bg-[var(--tt-scrim)] backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="modal-card-anim tt-scroll relative z-10 w-full max-w-[700px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--tt-border-strong)] bg-[var(--tt-modal)] px-6 py-6 shadow-[0_24px_70px_var(--tt-shadow)] flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--tt-border)]">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold tracking-tight text-[var(--tt-text)]">
              Add board from Atlas
            </h2>
            <p className="text-xs text-[var(--tt-sub)]">
              Search Atlas directly, paste an Atlas link (<strong className="font-medium text-[var(--tt-dim)]">Export → Copy API JSON link</strong>), or drop in board JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. URL / Board Slug Fetch */}
        <div className="flex flex-col gap-2">
          <label htmlFor="atlas-url" className="text-xs font-medium text-[var(--tt-dim)]">
            Atlas URL, API JSON link, or board ID
          </label>
          <div className="flex items-center gap-2">
            <input
              id="atlas-url"
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setCorsFallback(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFetchUrl();
              }}
              placeholder="https://atlas.moosylog.workers.dev/api/boards/3w6.json"
              className="flex-1 h-9 px-3 rounded-lg bg-[var(--tt-on)] border border-[var(--tt-border)] text-xs font-typing text-[var(--tt-text)] placeholder:text-[var(--tt-sub)]/70 focus:outline-none focus:border-[var(--tt-main)] transition-colors"
            />
            <button
              type="button"
              onClick={handleFetchUrl}
              disabled={!urlInput.trim() || loading}
              className="h-9 px-3.5 rounded-lg bg-[var(--tt-on-2)] hover:bg-[var(--tt-sel)] disabled:opacity-45 text-xs font-medium text-[var(--tt-text)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Load'}
            </button>
          </div>
          {corsFallback && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--tt-sub)]">
              <span>
                Open {corsFallback.boardId ? <strong className="text-[var(--tt-text)] font-typing">{corsFallback.boardId}</strong> : 'Atlas'}, click{' '}
                <strong className="text-[var(--tt-text)] font-medium">Export → Copy board JSON</strong>, and paste below.
              </span>
              <a
                href={corsFallback.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--tt-main)] hover:opacity-80 font-medium whitespace-nowrap"
              >
                Open in Atlas
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* 2. Searchable Live Atlas Directory */}
        {(atlasIndexLoading || (atlasIndex && atlasIndex.length > 0)) && (
          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--tt-dim)]">
                Browse Atlas{atlasIndex ? ` (${atlasIndex.length})` : ''}
              </span>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-md bg-[var(--tt-on)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSplitOnly(true)}
                    className={`h-6 px-2 rounded transition-colors cursor-pointer ${
                      splitOnly ? 'bg-[var(--tt-modal)] text-[var(--tt-text)] font-medium shadow-xs' : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
                    }`}
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitOnly(false)}
                    className={`h-6 px-2 rounded transition-colors cursor-pointer ${
                      !splitOnly ? 'bg-[var(--tt-modal)] text-[var(--tt-text)] font-medium shadow-xs' : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)]'
                    }`}
                  >
                    All
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-[var(--tt-sub)] absolute left-2 pointer-events-none" />
                  <input
                    type="text"
                    value={browseQuery}
                    onChange={(e) => setBrowseQuery(e.target.value)}
                    placeholder="Search boards…"
                    aria-label="Search Atlas boards"
                    className="h-7 w-[150px] sm:w-[190px] pl-7 pr-2.5 rounded-md bg-[var(--tt-on)] border border-[var(--tt-border)] text-[11px] font-typing text-[var(--tt-text)] placeholder:text-[var(--tt-sub)] focus:outline-none focus:border-[var(--tt-main)]"
                  />
                </div>
              </div>
            </div>

            {atlasIndexLoading ? (
              <div className="flex items-center gap-2 py-3 text-xs text-[var(--tt-sub)]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading Atlas directory…</span>
              </div>
            ) : filteredAtlasIndex.length === 0 ? (
              <p className="py-2 text-xs text-[var(--tt-sub)]">
                No {splitOnly ? 'split ' : ''}boards match “{browseQuery}”.{splitOnly ? ' Try switching to All.' : ''}
              </p>
            ) : (
              <div className="tt-scroll max-h-[148px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pr-1">
                {filteredAtlasIndex.map((item) => {
                  const isBusy = loadingBoardId === item.id;
                  const isLoaded = activeEntry?.id?.toLowerCase() === item.id.toLowerCase();
                  const label = item.identity?.name || item.id;
                  const vendor = item.identity?.vendor;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={loadingBoardId !== null}
                      onClick={() => handlePickFromAtlas(item)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer disabled:opacity-60 ${
                        isLoaded
                          ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)] font-medium'
                          : 'text-[var(--tt-dim)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
                      }`}
                    >
                      <span className="truncate">
                        {label}
                        {vendor ? <span className="text-[var(--tt-sub)] font-normal"> · {vendor}</span> : null}
                      </span>
                      <span className="text-[10.5px] font-typing text-[var(--tt-sub)] shrink-0 tabular-nums flex items-center gap-1">
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[var(--tt-main)]" />
                        ) : item.summary?.keys ? (
                          `${item.summary.keys}k`
                        ) : (
                          ''
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. JSON Paste / File Upload */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="atlas-json" className="text-xs font-medium text-[var(--tt-dim)]">
              Paste Atlas board or pack JSON
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json,.html"
                className="hidden"
                onChange={(e) => {
                  handleFileUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-6 px-2 rounded-md text-[11px] font-medium text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                Upload file
              </button>
              <a
                href={parsedUrlInfo?.atlasOpenUrl || 'https://atlas.moosylog.workers.dev/'}
                target="_blank"
                rel="noopener noreferrer"
                className="h-6 px-2 rounded-md text-[11px] font-medium text-[var(--tt-main)] hover:bg-[var(--tt-on)] flex items-center gap-1 transition-colors"
              >
                Browse Atlas
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <textarea
            id="atlas-json"
            value={jsonInput}
            onChange={(e) => handleJsonChange(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder='{"schemaVersion": 1, "id": "3w6", "identity": {"name": "3W6"}, "geometry": {"variants": [...]}}'
            className="tt-scroll w-full rounded-lg bg-[var(--tt-on)] border border-[var(--tt-border)] p-3 text-[11.5px] font-typing text-[var(--tt-text)] placeholder:text-[var(--tt-sub)]/60 focus:outline-none focus:border-[var(--tt-main)] transition-colors resize-y"
          />

          {errorMsg && !corsFallback && (
            <p className="flex items-start gap-1.5 text-xs text-[var(--tt-error)]">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </p>
          )}
        </div>

        {/* Multi-board Pack Picker */}
        {parsedBoards.length > 1 && (
          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--tt-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--tt-text)]">
                Choose a board ({parsedBoards.length} found)
              </span>
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[var(--tt-sub)] absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  value={packSearch}
                  onChange={(e) => setPackSearch(e.target.value)}
                  placeholder="Filter boards…"
                  className="h-7 pl-7 pr-2.5 rounded-md bg-[var(--tt-on)] border border-[var(--tt-border)] text-[11px] font-typing text-[var(--tt-text)] placeholder:text-[var(--tt-sub)] focus:outline-none focus:border-[var(--tt-main)]"
                />
              </div>
            </div>
            <div className="tt-scroll max-h-[140px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pr-1">
              {filteredPack.map(({ b, idx }) => {
                const active = idx === selectedIdx;
                const keys = getAtlasVariants(b)[getDefaultVariantIndex(b)]?.keys?.length ?? b.summary?.keys;
                return (
                  <button
                    key={`${b.id || idx}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedIdx(idx);
                      setVariantIdx(getDefaultVariantIndex(b));
                      setNameOverride('');
                    }}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)] font-medium'
                        : 'text-[var(--tt-dim)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
                    }`}
                  >
                    <span className="truncate">{getAtlasBoardName(b)}</span>
                    <span className="text-[10.5px] font-typing text-[var(--tt-sub)] shrink-0 tabular-nums">
                      {keys ? `${keys}k` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Board Preview */}
        {converted && (
          <div className="pt-4 border-t border-[var(--tt-border)] flex flex-col gap-3">
            {'error' in converted ? (
              <p className="text-xs text-[var(--tt-error)]">{converted.error}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                    <input
                      type="text"
                      value={nameOverride}
                      onChange={(e) => setNameOverride(e.target.value)}
                      placeholder={converted.def.label}
                      aria-label="Board display name"
                      className="h-7 px-2 -ml-2 rounded-md bg-transparent hover:bg-[var(--tt-on)] focus:bg-[var(--tt-on)] border border-transparent focus:border-[var(--tt-main)] text-sm font-semibold text-[var(--tt-text)] placeholder:text-[var(--tt-text)] focus:outline-none transition-colors max-w-[240px]"
                    />
                    <span className="text-xs font-typing text-[var(--tt-sub)] tabular-nums">
                      {converted.def.keyCount} keys · {converted.alphaSlotCount} alpha slots
                      {converted.encoderCount > 0 ? ` · ${converted.encoderCount} encoder${converted.encoderCount > 1 ? 's' : ''}` : ''}
                      {converted.fingerOverrideCount > 0 ? ' · finger map' : ''}
                      {converted.thumbDefaultCount > 0 ? ` · ${converted.thumbDefaultCount} thumb defaults` : ''}
                    </span>
                  </div>
                  {variants.length > 1 && (
                    <div className="flex items-center gap-1 font-typing">
                      {variants.map((v, i) => (
                        <button
                          key={v.id || i}
                          type="button"
                          onClick={() => {
                            setVariantIdx(i);
                            setNameOverride('');
                          }}
                          className={`h-6 px-2 rounded-md text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                            variantIdx === i
                              ? 'bg-[var(--tt-on-2)] text-[var(--tt-main)] font-medium'
                              : 'text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)]'
                          }`}
                        >
                          {v.keys?.length ?? ''}k
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {optionalAddonsCount > 0 && (
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--tt-dim)] cursor-pointer w-fit select-none">
                    <input
                      type="checkbox"
                      checked={includeOptionalAddons}
                      onChange={(e) => setIncludeOptionalAddons(e.target.checked)}
                      className="rounded accent-[var(--tt-main)] cursor-pointer"
                    />
                    <span>
                      Include optional add-ons ({optionalAddonsCount})
                    </span>
                  </label>
                )}

                <div className="rounded-xl bg-[var(--tt-on)] px-4 py-3">
                  <MiniBoardPreview board={converted.compiled} palette={palette} />
                </div>

                {converted.warnings.length > 0 && (
                  <div className="flex flex-col gap-1 text-[11.5px] text-[var(--tt-sub)]">
                    {converted.warnings.map((w, i) => (
                      <span key={i}>• {w}</span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Saved Custom Boards */}
        {customBoards.length > 0 && (
          <div className="pt-4 border-t border-[var(--tt-border)] flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--tt-dim)]">
              Your custom boards ({customBoards.length})
            </span>
            <div className="flex flex-col divide-y divide-[var(--tt-border)]/60">
              {customBoards.map((b) => {
                const isActive = b.id === activeBoardId;
                const isRenaming = renamingId === b.id;
                const meta = defById.get(b.id);
                const isCopied = copiedId === b.id;
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <input
                          type="text"
                          value={renameDraft}
                          autoFocus
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setRenamingId(null);
                            }
                          }}
                          aria-label={`Rename ${b.label}`}
                          className="flex-1 min-w-0 h-7 px-2 rounded-md bg-[var(--tt-on)] border border-[var(--tt-main)] text-xs text-[var(--tt-text)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitRename}
                          aria-label="Save name"
                          title="Save name"
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-main)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          title="Cancel rename"
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBoard(b.id);
                          onClose();
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left hover:text-[var(--tt-main)] transition-colors cursor-pointer"
                      >
                        {isActive ? (
                          <Check className="w-3.5 h-3.5 text-[var(--tt-main)] shrink-0" />
                        ) : (
                          <span className="w-3.5 shrink-0" />
                        )}
                        <span className={`truncate ${isActive ? 'text-[var(--tt-text)] font-medium' : 'text-[var(--tt-dim)]'}`}>
                          {b.label}
                        </span>
                        <span className="text-[11px] font-typing text-[var(--tt-sub)] shrink-0 tabular-nums">
                          {b.keyCount}
                        </span>
                      </button>
                    )}

                    {!isRenaming && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(b)}
                          aria-label={`Copy Cadence link for ${b.label}`}
                          title={isCopied ? 'Copied link' : 'Copy Cadence deep link'}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-main)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-[var(--tt-main)]" /> : <Link2 className="w-3.5 h-3.5" />}
                        </button>
                        {meta?.sourceUrl && (
                          <a
                            href={meta.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${b.label} in Atlas`}
                            title="Open in Atlas"
                            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-main)] hover:bg-[var(--tt-on)] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => startRename(b)}
                          aria-label={`Rename ${b.label}`}
                          title={`Rename ${b.label}`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-text)] hover:bg-[var(--tt-on)] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBoard(b.id)}
                          aria-label={`Remove ${b.label}`}
                          title={`Remove ${b.label}`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--tt-sub)] hover:text-[var(--tt-error)] hover:bg-[var(--tt-error)]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-4 border-t border-[var(--tt-border)]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg bg-[var(--tt-on)] hover:bg-[var(--tt-on-2)] text-xs font-medium text-[var(--tt-dim)] hover:text-[var(--tt-text)] transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!canAdd}
            onClick={handleCommit}
            className="h-9 px-4 rounded-lg bg-[var(--tt-main)] hover:opacity-90 disabled:opacity-35 text-xs font-medium text-white flex items-center gap-1.5 transition-opacity cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {alreadySaved ? 'Update board' : 'Add board'}
          </button>
        </div>
      </div>
    </div>
  );
}
