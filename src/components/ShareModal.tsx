import {
  Check,
  Copy,
  Download,
  FileDown,
  GalleryHorizontal,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackEvent } from '../lib/analytics';
import type { BoardState } from '../types';
import {
  downloadBoardPdf,
  downloadShareGraphic,
  renderShareGraphic,
  type ShareGraphicFormat,
} from '../utils/canvasExporter';

interface ShareModalProps {
  isOpen: boolean;
  board: BoardState;
  onClose: () => void;
}

type ShareTab = 'ig_story' | 'x_post' | 'x_carousel';

export function ShareModal({ isOpen, board, onClose }: ShareModalProps) {
  const [tab, setTab] = useState<ShareTab>('ig_story');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [carouselPreview2Url, setCarouselPreview2Url] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setPreviewUrl(null);
    setCarouselPreview2Url(null);

    const buildPreviews = async () => {
      try {
        if (tab === 'x_carousel') {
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
      }
    };

    void buildPreviews();
    return () => {
      cancelled = true;
    };
  }, [isOpen, tab, board]);

  if (!isOpen) return null;

  const caption =
    tab === 'ig_story'
      ? `Mapped out the year I'm building on ArcBoard. Free lock screen wallpaper at arcboard.archid.tech.`
      : tab === 'x_carousel'
      ? `Swipe through my 2027 vision board. Laptop wallpaper first, phone lock screen second. Made free on ArcBoard.`
      : `Mapped out the year I'm building on ArcBoard. Free wallpaper at arcboard.archid.tech.`;

  const handleDownloadShare = async (format: ShareGraphicFormat) => {
    setDownloading(format);
    try {
      await downloadShareGraphic(board, format);
      void trackEvent(format === 'ig_story' ? 'download_ig_story' : 'download_x_post', {
        theme: board.theme,
        detail: format,
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadBothCarousel = async () => {
    setDownloading('carousel_both');
    try {
      await downloadShareGraphic(board, 'x_carousel_1');
      await new Promise((r) => setTimeout(r, 180));
      await downloadShareGraphic(board, 'x_carousel_2');
      void trackEvent('download_x_post', {
        theme: board.theme,
        detail: 'x_carousel_pair',
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPdf = async (orientation: 'landscape' | 'portrait') => {
    setDownloading(`pdf_${orientation}`);
    try {
      await downloadBoardPdf(board, orientation);
      void trackEvent('download_pdf', {
        theme: board.theme,
        detail: orientation,
      });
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Share and print your ArcBoard"
    >
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-zinc-950/15 bg-[#fafaf8] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 text-zinc-500 transition hover:bg-zinc-200/60 hover:text-zinc-950"
          aria-label="Close share dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950">
          Export &amp; share your board
        </h3>
        <p className="mt-1 text-sm text-zinc-600">
          Single clean device framing per format, plus landscape PDF for color printing.
        </p>

        {/* Format tabs */}
        <div className="mt-5 grid grid-cols-3 border border-zinc-950/15 bg-white">
          <button
            type="button"
            onClick={() => setTab('ig_story')}
            className={`flex flex-col items-center gap-1 border-r border-zinc-950/12 px-3 py-3 text-xs font-semibold transition ${
              tab === 'ig_story'
                ? 'bg-zinc-950 text-white'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>IG Story</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">1080 × 1920</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('x_post')}
            className={`flex flex-col items-center gap-1 border-r border-zinc-950/12 px-3 py-3 text-xs font-semibold transition ${
              tab === 'x_post'
                ? 'bg-zinc-950 text-white'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <Monitor className="h-4 w-4" />
            <span>X Post</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">1200 × 675</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('x_carousel')}
            className={`flex flex-col items-center gap-1 px-3 py-3 text-xs font-semibold transition ${
              tab === 'x_carousel'
                ? 'bg-zinc-950 text-white'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <GalleryHorizontal className="h-4 w-4" />
            <span>X Carousel</span>
            <span className="font-mono text-[10px] opacity-70 tabular-nums">2 swipe slides</span>
          </button>
        </div>

        {/* Live rendered preview */}
        <div className="mt-4 border border-zinc-950/12 bg-zinc-200/50 p-4">
          {tab === 'x_carousel' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                  Slide 01 · Laptop HD
                </div>
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="X Carousel slide 1 preview"
                    className="w-full border border-zinc-950/12 object-contain"
                  />
                ) : (
                  <div className="aspect-video w-full animate-pulse bg-zinc-300/70" />
                )}
              </div>
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                  Slide 02 · Phone Lock Screen
                </div>
                {carouselPreview2Url ? (
                  <img
                    src={carouselPreview2Url}
                    alt="X Carousel slide 2 preview"
                    className="w-full border border-zinc-950/12 object-contain"
                  />
                ) : (
                  <div className="aspect-video w-full animate-pulse bg-zinc-300/70" />
                )}
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={tab === 'ig_story' ? 'IG Story preview' : 'X Post preview'}
                  className={`border border-zinc-950/12 object-contain ${
                    tab === 'ig_story' ? 'max-h-[340px]' : 'w-full'
                  }`}
                />
              ) : (
                <div
                  className={`animate-pulse bg-zinc-300/70 ${
                    tab === 'ig_story' ? 'h-[300px] w-[169px]' : 'aspect-video w-full'
                  }`}
                />
              )}
            </div>
          )}
        </div>

        {/* Caption */}
        <div className="mt-4 flex items-start justify-between gap-3 border border-zinc-950/12 bg-white p-3">
          <p className="text-xs leading-relaxed text-zinc-700">{caption}</p>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1 border border-zinc-950/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 transition hover:bg-zinc-950 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Primary download actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          {tab === 'x_carousel' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadBothCarousel}
                disabled={downloading !== null}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-zinc-950 px-4 py-3 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{downloading === 'carousel_both' ? 'Rendering slides...' : 'Download both slides'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadShare('x_carousel_1')}
                disabled={downloading !== null}
                className="border border-zinc-950/20 bg-white px-3.5 py-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950 disabled:opacity-60"
              >
                Slide 1
              </button>
              <button
                type="button"
                onClick={() => handleDownloadShare('x_carousel_2')}
                disabled={downloading !== null}
                className="border border-zinc-950/20 bg-white px-3.5 py-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950 disabled:opacity-60"
              >
                Slide 2
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleDownloadShare(tab)}
              disabled={downloading !== null}
              className="inline-flex w-full items-center justify-center gap-2 bg-zinc-950 px-4 py-3 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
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
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-950/12 pt-4">
          <div>
            <p className="text-xs font-bold text-zinc-950">Print for your room wall</p>
            <p className="text-[11px] text-zinc-500">Full-color A4 PDF ready for print shops.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadPdf('landscape')}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>{downloading === 'pdf_landscape' ? 'Building...' : 'Landscape PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf('portrait')}
              disabled={downloading !== null}
              className="inline-flex items-center gap-1.5 border border-zinc-950/20 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 disabled:opacity-60"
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
