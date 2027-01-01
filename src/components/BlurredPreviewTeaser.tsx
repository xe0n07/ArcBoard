import { ArrowUpRight, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BlurStyleId, BoardState } from '../types';
import { getRevealCountdown, renderBlurredCanvas } from '../utils/blurExporter';
import { renderBoardCanvas } from '../utils/canvasExporter';

interface BlurredPreviewTeaserProps {
  board: BoardState;
  onOpenBlurModal: () => void;
}

const PREVIEW_MODES: Array<{ id: BlurStyleId; label: string }> = [
  { id: 'smear', label: 'Smear' },
  { id: 'frosted', label: 'Frosted' },
  { id: 'pixel', label: 'Pixel' },
];

/**
 * Compact live blurred-board teaser displayed right in the hero so visitors
 * immediately see what Paint smear, Frosted glass, and Pixel mosaic reveals
 * look like before clicking "Share blurred".
 */
export function BlurredPreviewTeaser({ board, onOpenBlurModal }: BlurredPreviewTeaserProps) {
  const [activeStyle, setActiveStyle] = useState<BlurStyleId>('smear');
  const [previewUrls, setPreviewUrls] = useState<Partial<Record<BlurStyleId, string>>>({});

  const revealDate = board.revealDate || '2027-12-31';
  const countdown = getRevealCountdown(revealDate);

  // Use a lightweight dependency signature so dragging cards doesn't thrash canvas regeneration.
  const signature = `${board.boardStyle}|${board.theme}|${board.title}|${board.year}|${revealDate}|${board.goals.length}|${board.goals
    .map((g) => `${g.id}:${g.style}:${g.cutoutMode || ''}:${g.imageUrl ? 1 : 0}`)
    .join(',')}`;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const sourceCanvas = await renderBoardCanvas(board, 'laptop');
          const nextUrls: Partial<Record<BlurStyleId, string>> = {};
          for (const mode of PREVIEW_MODES) {
            const blurred = renderBlurredCanvas({
              sourceCanvas,
              aspect: '4:5',
              style: mode.id,
              keepTitle: true,
              year: board.year || '2027',
              boardTitle: board.title || '',
              revealDate,
            });
            // Downscale thumbnail slightly for crisp, instant rendering in the hero card
            const thumb = document.createElement('canvas');
            thumb.width = 216;
            thumb.height = 270;
            const tctx = thumb.getContext('2d');
            if (tctx) {
              tctx.drawImage(blurred, 0, 0, thumb.width, thumb.height);
              nextUrls[mode.id] = thumb.toDataURL('image/jpeg', 0.8);
            }
          }
          if (!cancelled) setPreviewUrls(nextUrls);
        } catch {
          // Graceful no-op if canvas cannot render yet
        }
      })();
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const activeUrl = previewUrls[activeStyle];

  return (
    <div className="blurred-teaser-shell mt-4">
      <span
        className="pointer-events-none absolute -top-2.5 right-3 z-20 inline-flex items-center gap-1 rounded-[2px] border border-white/80 bg-zinc-950 px-2 py-[2px] font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.35)] dark:border-white/90 dark:bg-white dark:text-zinc-950"
        aria-label="Trending feature"
      >
        <TrendingUp className="h-2.5 w-2.5 text-amber-400 dark:text-amber-600" strokeWidth={2.6} />
        <span>Trending</span>
      </span>

      <div className="blurred-teaser-beam-clip">
        <div className="relative z-10 flex items-center gap-3 bg-white/95 px-2.5 pb-2.5 pt-3.5 backdrop-blur-sm dark:bg-[#1b1916]/95">
          <button
            type="button"
            onClick={onOpenBlurModal}
            className="group relative flex h-[74px] w-[60px] shrink-0 items-center justify-center overflow-hidden border border-zinc-950/15 bg-zinc-900 dark:border-zinc-600"
            aria-label="Preview and share blurred teaser"
          >
            {activeUrl ? (
              <img
                src={activeUrl}
                alt={`Blurred ${activeStyle} board teaser`}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="h-full w-full bg-[linear-gradient(135deg,#2a2723_0%,#5c5347_50%,#1f1d1a_100%)] blur-[2px]" />
            )}
            <span className="sr-only">Open blurred share preview</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                Blurred teaser preview
              </span>
              <span className="font-mono text-[10px] font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
                Reveal {countdown.formattedDate}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex border border-zinc-950/15 dark:border-zinc-700">
                {PREVIEW_MODES.map((mode, idx) => {
                  const selected = activeStyle === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setActiveStyle(mode.id)}
                      className={`px-2 py-1 text-[10px] font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                      } ${
                        selected
                          ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                          : 'bg-white text-zinc-600 hover:text-zinc-950 dark:bg-[#141311] dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onOpenBlurModal}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-bold text-zinc-950 underline decoration-zinc-400 underline-offset-4 transition hover:decoration-zinc-950 dark:text-[#f5f2ec] dark:decoration-zinc-500 dark:hover:decoration-white"
              >
                <span>Customize</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
