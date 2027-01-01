import { Bookmark, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { SavedPinRecord } from '../utils/savedPinsVault';

interface SavedPinsDrawerProps {
  isOpen: boolean;
  savedPins: SavedPinRecord[];
  currentGoalCount: number;
  onClose: () => void;
  onSaveCurrentPins: () => void;
  onAddSinglePin: (record: SavedPinRecord) => void;
  onRestoreAllPins: () => void;
  onRemoveSavedPin: (id: string) => void;
  onClearAllSavedPins: () => void;
}

const STYLE_LABELS: Record<string, string> = {
  cutout: 'Cut-out',
  polaroid: 'Polaroid',
  poster: 'Poster',
  boarding: 'Pass',
  bib: 'Race Bib',
  plaque: 'Plaque',
  note: 'Note',
};

function formatSavedDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function SavedPinsDrawer({
  isOpen,
  savedPins,
  currentGoalCount,
  onClose,
  onSaveCurrentPins,
  onAddSinglePin,
  onRestoreAllPins,
  onRemoveSavedPin,
  onClearAllSavedPins,
}: SavedPinsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Saved pins vault"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col border border-zinc-950/15 bg-white text-zinc-950 shadow-2xl dark:border-zinc-700 dark:bg-[#1a1816] dark:text-[#f5f2ec]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-950/12 px-5 py-4 dark:border-zinc-800">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              <Bookmark className="h-3 w-3" />
              <span>Saved pins · No login</span>
            </div>
            <h3 className="mt-1 font-display text-xl font-extrabold tracking-tight">
              Your reusable goal pins
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Stored privately in this browser with local storage &amp; a 1-year cookie backup. Your board opens fresh every visit, and your saved text pins stay ready whenever you return.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved pins"
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-zinc-950/15 text-zinc-700 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-950/10 bg-[#fafaf8] px-5 py-3 dark:border-zinc-800 dark:bg-[#141311]">
          <button
            type="button"
            onClick={onSaveCurrentPins}
            className="inline-flex items-center gap-1.5 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Save current {currentGoalCount} pins</span>
          </button>

          {savedPins.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestoreAllPins();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 border border-zinc-950/20 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Load all</span>
              </button>
              <button
                type="button"
                onClick={onClearAllSavedPins}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
              >
                <span>Clear</span>
              </button>
            </div>
          )}
        </div>

        {/* Pin list */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {savedPins.length === 0 ? (
            <div className="border border-dashed border-zinc-950/20 px-4 py-10 text-center dark:border-zinc-700">
              <p className="font-display text-sm font-bold">No saved pins yet</p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Add or edit any goal on your board — or click &ldquo;Save current pins&rdquo; above — so you never have to retype them next time you visit.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-950/10 border-y border-zinc-950/10 dark:divide-zinc-800 dark:border-zinc-800">
              {savedPins.map((pin) => (
                <li
                  key={`${pin.id}-${pin.savedAt}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-display text-sm font-bold text-zinc-950 dark:text-[#f5f2ec]">
                        {pin.title}
                      </span>
                      <span className="border border-zinc-950/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                        {pin.tileKind === 'quote'
                          ? 'Quote'
                          : pin.tileKind === 'word'
                            ? 'Word'
                            : STYLE_LABELS[pin.style] || pin.style}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {pin.metric && <span className="font-semibold text-zinc-700 dark:text-zinc-300">{pin.metric}</span>}
                      {pin.date && <span>{pin.date}</span>}
                      <span className="opacity-75">· Saved {formatSavedDate(pin.savedAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAddSinglePin(pin)}
                      className="inline-flex items-center gap-1 border border-zinc-950/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedPin(pin.id)}
                      aria-label={`Remove saved pin ${pin.title}`}
                      className="flex h-7 w-7 items-center justify-center text-zinc-400 transition hover:text-zinc-950 dark:hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer note */}
        <div className="border-t border-zinc-950/10 bg-[#fafaf8] px-5 py-2.5 text-[10px] text-zinc-500 dark:border-zinc-800 dark:bg-[#141311] dark:text-zinc-400">
          Photos are never stored in the vault — only your goal text, dates, metrics, and card styles.
        </div>
      </div>
    </div>
  );
}
