import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  GalleryHorizontal,
  Monitor,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackEvent } from '../lib/analytics';
import type { BlurAspectId, BlurStyleId, BoardState } from '../types';
import {
  BLUR_DIMENSIONS,
  buildBlurCaption,
  downloadRevealIcs,
  getRevealCountdown,
  renderBlurredCanvas,
  renderThenVsNowCard,
} from '../utils/blurExporter';
import {
  downloadBoardPdf,
  downloadShareGraphic,
  renderBoardCanvas,
  renderShareGraphic,
  type ShareGraphicFormat,
} from '../utils/canvasExporter';
import { DatePicker } from './DatePicker';

export type ShareTab = 'blur' | 'ig_story' | 'x_post' | 'x_carousel';

interface ShareModalProps {
  isOpen: boolean;
  initialTab?: ShareTab;
  board: BoardState;
  onClose: () => void;
  onUpdateRevealDate: (revealDate: string) => void;
  onSaveBlurredSnapshot: (snapshotDataUrl: string) => void;
  onBeforeExport?: () => boolean;
  onExportComplete?: () => void;
}

const BLUR_STYLES: Array<{ id: BlurStyleId; label: string; hint: string }> = [
  { id: 'smear', label: 'Paint smear', hint: 'Brushstroke cover' },
  { id: 'frosted', label: 'Frosted glass', hint: 'Soft matte veil' },
  { id: 'pixel', label: 'Pixel mosaic', hint: 'Chunky color grid' },
];

const BLUR_ASPECTS: Array<{ id: BlurAspectId; label: string }> = [
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '9:16', label: '9:16' },
];

function loadImageEl(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function ShareModal({
  isOpen,
  initialTab = 'blur',
  board,
  onClose,
  onUpdateRevealDate,
  onSaveBlurredSnapshot,
  onBeforeExport,
  onExportComplete,
}: ShareModalProps) {
  const [tab, setTab] = useState<ShareTab>(initialTab);
  const [blurStyle, setBlurStyle] = useState<BlurStyleId>('smear');
  const [blurAspect, setBlurAspect] = useState<BlurAspectId>('4:5');
  const [keepTitle, setKeepTitle] = useState(true);
  const [showThenNow, setShowThenNow] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [carouselPreview2Url, setCarouselPreview2Url] = useState<string | null>(null);
  const [thenNowUrl, setThenNowUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [icsSaved, setIcsSaved] = useState(false);
  const [rendering, setRendering] = useState(false);

  // Sync tab whenever modal opens via a specific CTA button
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setShowThenNow(false);
    }
  }, [isOpen, initialTab]);

  // Allow closing ShareModal with Escape without resetting active tab on re-renders
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const revealDate = board.revealDate || '2027-12-31';
  const countdown = getRevealCountdown(revealDate);
  const canRevealNaturally = countdown.isRevealDay || countdown.isPastReveal;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setPreviewUrl(null);
    setCarouselPreview2Url(null);
    setThenNowUrl(null);
    setRendering(true);

    const buildPreviews = async () => {
      try {
        if (tab === 'blur') {
          const sourceDevice = blurAspect === '9:16' ? 'mobile' : 'laptop';
          const sourceCanvas = await renderBoardCanvas(board, sourceDevice);
          const blurredCanvas = renderBlurredCanvas({
            sourceCanvas,
            aspect: blurAspect,
            style: blurStyle,
            keepTitle,
            year: board.year || '2027',
            boardTitle: board.title || '',
            revealDate,
          });
          if (!cancelled) {
            setPreviewUrl(blurredCanvas.toDataURL('image/png'));
          }

          if (showThenNow || canRevealNaturally) {
            let compareBlurred = blurredCanvas;
            if (board.blurredSnapshot) {
              const savedImg = await loadImageEl(board.blurredSnapshot);
              if (savedImg) {
                const tmp = document.createElement('canvas');
                tmp.width = savedImg.width;
                tmp.height = savedImg.height;
                const tctx = tmp.getContext('2d');
                if (tctx) {
                  tctx.drawImage(savedImg, 0, 0);
                  compareBlurred = tmp;
                }
              }
            }
            const realCanvas = await renderBoardCanvas(board, 'laptop');
            const cardCanvas = renderThenVsNowCard({
              blurredCanvas: compareBlurred,
              realCanvas,
              board,
            });
            if (!cancelled) {
              setThenNowUrl(cardCanvas.toDataURL('image/png'));
            }
          }
        } else if (tab === 'x_carousel') {
          const [c1, c2] = await Promise.all([
            renderShareGraphic(board, 'x_carousel_1'),
            renderShareGraphic(board, 'x_carousel_2'),
          ]);
          if (!cancelled) {
            setPreviewUrl(c1.toDataURL('image/png'));
            setCarouselPreview2Url(c2.toDataURL('image/png'));
          }
        } else {
          const c = await renderShareGraphic(board, tab);
          if (!cancelled) setPreviewUrl(c.toDataURL('image/png'));
        }
      } catch {
        // Preview fallback
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void buildPreviews();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    tab,
    blurStyle,
    blurAspect,
    keepTitle,
    showThenNow,
    canRevealNaturally,
    revealDate,
    board,
  ]);

  if (!isOpen) return null;

  const caption =
    tab === 'blur'
      ? buildBlurCaption(board.year || '2027', revealDate)
      : tab === 'ig_story'
      ? `Mapped out the year I'm building on ArcBoard at arcboard.archid.tech.`
      : tab === 'x_carousel'
      ? `Swipe through my ${board.year || '2027'} vision board. Laptop wallpaper first, phone lock screen second. Made on ArcBoard.`
      : `Mapped out the year I'm building on ArcBoard at arcboard.archid.tech.`;

  const slug =
    (board.title || 'arcboard')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'arcboard';

  const handleDownloadBlurred = async () => {
    if (onBeforeExport && !onBeforeExport()) return;
    setDownloading('blur');
    try {
      const sourceDevice = blurAspect === '9:16' ? 'mobile' : 'laptop';
      const sourceCanvas = await renderBoardCanvas(board, sourceDevice);
      const blurredCanvas = renderBlurredCanvas({
        sourceCanvas,
        aspect: blurAspect,
        style: blurStyle,
        keepTitle,
        year: board.year || '2027',
        boardTitle: board.title || '',
        revealDate,
      });

      // Save compact blurred snapshot locally so "Blurred then / Real now" works later
      try {
        const snap = document.createElement('canvas');
        const snapW = 360;
        const snapH = Math.round((blurredCanvas.height / blurredCanvas.width) * snapW);
        snap.width = snapW;
        snap.height = snapH;
        const sctx = snap.getContext('2d');
        if (sctx) {
          sctx.drawImage(blurredCanvas, 0, 0, snapW, snapH);
          onSaveBlurredSnapshot(snap.toDataURL('image/jpeg', 0.65));
        }
      } catch {
        // Ignore storage snapshot errors
      }

      const dims = BLUR_DIMENSIONS[blurAspect];
      const link = document.createElement('a');
      link.href = blurredCanvas.toDataURL('image/png');
      link.download = `${slug}-blurred-${blurStyle}-${dims.width}x${dims.height}.png`;
      link.click();

      void trackEvent('share_open', {
        theme: board.theme,
        detail: `blur_${blurStyle}_${blurAspect}`,
      });
      onExportComplete?.();
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadThenNow = async () => {
    if (!thenNowUrl) return;
    if (onBeforeExport && !onBeforeExport()) return;
    setDownloading('then_now');
    try {
      const link = document.createElement('a');
      link.href = thenNowUrl;
      link.download = `${slug}-reveal-${board.year || '2027'}.png`;
      link.click();
      void trackEvent('share_open', { theme: board.theme, detail: 'then_vs_now' });
      onExportComplete?.();
    } finally {
      setDownloading(null);
    }
  };

  const handleAddReminder = () => {
    downloadRevealIcs({
      title: board.title || 'ArcBoard',
      year: board.year || '2027',
      revealDate,
    });
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
    void trackEvent('share_open', { theme: board.theme, detail: 'ics_reminder' });
  };

  const handleDownloadShare = async (format: ShareGraphicFormat) => {
    if (onBeforeExport && !onBeforeExport()) return;
    setDownloading(format);
    try {
      await downloadShareGraphic(board, format);
      void trackEvent(format === 'ig_story' ? 'download_ig_story' : 'download_x_post', {
        theme: board.theme,
        detail: format,
      });
      onExportComplete?.();
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadBothCarousel = async () => {
    if (onBeforeExport && !onBeforeExport()) return;
    setDownloading('carousel_both');
    try {
      await downloadShareGraphic(board, 'x_carousel_1');
      await new Promise((r) => setTimeout(r, 180));
      await downloadShareGraphic(board, 'x_carousel_2');
      void trackEvent('download_x_post', {
        theme: board.theme,
        detail: 'x_carousel_pair',
      });
      onExportComplete?.();
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPdf = async (orientation: 'landscape' | 'portrait') => {
    if (onBeforeExport && !onBeforeExport()) return;
    setDownloading(`pdf_${orientation}`);
    try {
      await downloadBoardPdf(board, orientation);
      void trackEvent('download_pdf', {
        theme: board.theme,
        detail: orientation,
      });
      onExportComplete?.();
    } finally {
      setDownloading(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted iframe
    }
  };

  const activeTabClass =
    'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]';
  const inactiveTabClass =
    'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#2a2723]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share and print your ArcBoard"
    >
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-zinc-950/15 bg-[#fafaf8] p-4 shadow-2xl dark:border-zinc-700 dark:bg-[#1a1816] sm:p-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 text-zinc-500 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          aria-label="Close share dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className="font-display text-xl font-extrabold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
          Share &amp; export your board
        </h3>
        <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
          Post a blurred teaser now and reveal the real board on your chosen date.
        </p>

        {/* Format tabs */}
        <div className="mt-3 grid grid-cols-2 border border-zinc-950/15 bg-white dark:border-zinc-700 dark:bg-[#141311] sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setTab('blur')}
            className={`flex flex-col items-center gap-1 border-b border-r border-zinc-950/12 px-2.5 py-3 text-xs font-semibold transition dark:border-zinc-800 sm:border-b-0 ${
              tab === 'blur' ? activeTabClass : inactiveTabClass
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Share blurred</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">1:1 · 4:5 · 9:16</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ig_story')}
            className={`flex flex-col items-center gap-1 border-b border-zinc-950/12 px-2.5 py-3 text-xs font-semibold transition dark:border-zinc-800 sm:border-b-0 sm:border-r ${
              tab === 'ig_story' ? activeTabClass : inactiveTabClass
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>IG Story</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">1080 × 1920</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('x_post')}
            className={`flex flex-col items-center gap-1 border-r border-zinc-950/12 px-2.5 py-3 text-xs font-semibold transition dark:border-zinc-800 ${
              tab === 'x_post' ? activeTabClass : inactiveTabClass
            }`}
          >
            <Monitor className="h-4 w-4" />
            <span>X Post</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">1200 × 675</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('x_carousel')}
            className={`flex flex-col items-center gap-1 px-2.5 py-3 text-xs font-semibold transition ${
              tab === 'x_carousel' ? activeTabClass : inactiveTabClass
            }`}
          >
            <GalleryHorizontal className="h-4 w-4" />
            <span>X Carousel</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">2 swipe slides</span>
          </button>
        </div>

        {/* Blur controls */}
        {tab === 'blur' && (
          <div className="mt-3 space-y-2.5 border border-zinc-950/12 bg-white p-3 dark:border-zinc-800 dark:bg-[#141311]">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Obscure style (pixels destroyed)
                </span>
                <div className="grid grid-cols-3 border border-zinc-950/15 dark:border-zinc-700">
                  {BLUR_STYLES.map((opt, idx) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBlurStyle(opt.id)}
                      className={`px-2 py-2 text-[11px] font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                      } ${blurStyle === opt.id ? activeTabClass : inactiveTabClass}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-3">
                <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  Size
                </span>
                <div className="grid grid-cols-3 border border-zinc-950/15 dark:border-zinc-700">
                  {BLUR_ASPECTS.map((opt, idx) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBlurAspect(opt.id)}
                      className={`px-2 py-2 font-mono text-[11px] font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                      } ${blurAspect === opt.id ? activeTabClass : inactiveTabClass}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-3">
                <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                  Overlay
                </span>
                <button
                  type="button"
                  onClick={() => setKeepTitle((prev) => !prev)}
                  className={`flex w-full items-center justify-center gap-1.5 border px-2 py-2 text-[11px] font-semibold transition ${
                    keepTitle
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-[#f5f2ec] dark:bg-[#f5f2ec] dark:text-[#141311]'
                      : 'border-zinc-950/15 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {keepTitle ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{keepTitle ? 'Year & title on' : 'Fully blank'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-950/10 pt-3 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] text-teal-700 dark:text-teal-400">
                  <span>Reveal date</span>
                  <DatePicker
                    value={revealDate}
                    compact
                    ariaLabel="Pick reveal date"
                    onChange={(nextIso) => onUpdateRevealDate(nextIso)}
                  />
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {countdown.label}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddReminder}
                  className="inline-flex items-center gap-1.5 border border-zinc-950/20 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#1a1816] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  {icsSaved ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <CalendarPlus className="h-3.5 w-3.5" />}
                  <span>{icsSaved ? 'Saved .ics' : 'Add reminder'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowThenNow((prev) => !prev)}
                  className={`border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    showThenNow || canRevealNaturally
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-[#f5f2ec] dark:bg-[#f5f2ec] dark:text-[#141311]'
                      : 'border-zinc-950/20 text-zinc-700 hover:border-zinc-950 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-400'
                  }`}
                >
                  {showThenNow ? 'Hide Then/Now' : 'Preview Then/Now'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live rendered preview */}
        <div className="mt-3 border border-zinc-950/12 bg-zinc-200/50 p-3 dark:border-zinc-800 dark:bg-[#11100e]">
          {tab === 'x_carousel' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  Slide 01 · Laptop HD
                </div>
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="X Carousel slide 1 preview"
                    className="w-full border border-zinc-950/12 object-contain dark:border-zinc-700"
                  />
                ) : (
                  <div className="aspect-video w-full animate-pulse bg-zinc-300/70 dark:bg-zinc-800" />
                )}
              </div>
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  Slide 02 · Phone Lock Screen
                </div>
                {carouselPreview2Url ? (
                  <img
                    src={carouselPreview2Url}
                    alt="X Carousel slide 2 preview"
                    className="w-full border border-zinc-950/12 object-contain dark:border-zinc-700"
                  />
                ) : (
                  <div className="aspect-video w-full animate-pulse bg-zinc-300/70 dark:bg-zinc-800" />
                )}
              </div>
            </div>
          ) : tab === 'blur' && (showThenNow || canRevealNaturally) ? (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                Blurred then / Real now comparison card
              </div>
              {thenNowUrl ? (
                <img
                  src={thenNowUrl}
                  alt="Blurred then and real now reveal card"
                  className="w-full border border-zinc-950/12 object-contain dark:border-zinc-700"
                />
              ) : (
                <div className="aspect-[16/10] w-full animate-pulse bg-zinc-300/70 dark:bg-zinc-800" />
              )}
            </div>
          ) : (
            <div className="flex justify-center">
              {previewUrl && !rendering ? (
                <img
                  src={previewUrl}
                  alt={
                    tab === 'blur'
                      ? 'Blurred teaser preview'
                      : tab === 'ig_story'
                      ? 'IG Story preview'
                      : 'X Post preview'
                  }
                  className={`border border-zinc-950/12 object-contain dark:border-zinc-700 ${
                    tab === 'ig_story' || (tab === 'blur' && blurAspect === '9:16')
                      ? 'max-h-[268px]'
                      : tab === 'blur'
                      ? 'max-h-[268px]'
                      : 'w-full'
                  }`}
                />
              ) : (
                <div
                  className={`animate-pulse bg-zinc-300/70 dark:bg-zinc-800 ${
                    tab === 'ig_story' || (tab === 'blur' && blurAspect === '9:16')
                      ? 'h-[260px] w-[146px]'
                      : tab === 'blur' && blurAspect === '1:1'
                      ? 'h-[250px] w-[250px]'
                      : tab === 'blur'
                      ? 'h-[260px] w-[208px]'
                      : 'aspect-video w-full'
                  }`}
                />
              )}
            </div>
          )}
        </div>

        {/* Caption */}
        <div className="mt-3 flex items-start justify-between gap-3 border border-zinc-950/12 bg-white p-2.5 dark:border-zinc-800 dark:bg-[#141311]">
          <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">{caption}</p>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1 border border-zinc-950/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Primary download actions */}
        <div className="mt-3 flex flex-wrap gap-2">
          {tab === 'blur' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadBlurred}
                disabled={downloading !== null}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-zinc-950 px-4 py-3 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>
                  {downloading === 'blur'
                    ? 'Rendering teaser...'
                    : `Download blurred ${blurAspect} (${BLUR_DIMENSIONS[blurAspect].width}×${BLUR_DIMENSIONS[blurAspect].height})`}
                </span>
              </button>
              {(showThenNow || canRevealNaturally) && thenNowUrl && (
                <button
                  type="button"
                  onClick={handleDownloadThenNow}
                  disabled={downloading !== null}
                  className="border border-zinc-950 bg-white px-4 py-3 text-xs font-bold text-zinc-950 transition hover:bg-zinc-950 hover:text-white disabled:opacity-60 dark:border-[#f5f2ec] dark:bg-transparent dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  {downloading === 'then_now' ? 'Saving...' : 'Download Then/Now'}
                </button>
              )}
            </>
          ) : tab === 'x_carousel' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadBothCarousel}
                disabled={downloading !== null}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-zinc-950 px-4 py-3 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
              >
                <Download className="h-4 w-4" />
                <span>{downloading === 'carousel_both' ? 'Rendering slides...' : 'Download both slides'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadShare('x_carousel_1')}
                disabled={downloading !== null}
                className="border border-zinc-950/20 bg-white px-3.5 py-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200"
              >
                Slide 1
              </button>
              <button
                type="button"
                onClick={() => handleDownloadShare('x_carousel_2')}
                disabled={downloading !== null}
                className="border border-zinc-950/20 bg-white px-3.5 py-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200"
              >
                Slide 2
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleDownloadShare(tab)}
              disabled={downloading !== null}
              className="inline-flex w-full items-center justify-center gap-2 bg-zinc-950 px-4 py-3 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              <Download className="h-4 w-4" />
              <span>
                {downloading === tab
                  ? 'Rendering PNG...'
                  : tab === 'ig_story'
                  ? 'Download IG Story PNG'
                  : 'Download X Post PNG'}
              </span>
            </button>
          )}
        </div>

        {/* Printable PDF section */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-950/12 pt-4 dark:border-zinc-800">
          <div>
            <p className="text-xs font-bold text-zinc-950 dark:text-[#f5f2ec]">Print for your room wall</p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Full-color A4 PDF ready for print shops.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadPdf('landscape')}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>{downloading === 'pdf_landscape' ? 'Building...' : 'Landscape PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf('portrait')}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 border border-zinc-950/20 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>{downloading === 'pdf_portrait' ? 'Building...' : 'Portrait PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
