import { Check, Copy, Download, Monitor, Share2, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import type { BoardState } from '../types';
import { downloadShareGraphic } from '../utils/canvasExporter';

interface ShareModalProps {
  isOpen: boolean;
  board: BoardState;
  onClose: () => void;
}

export function ShareModal({ isOpen, board, onClose }: ShareModalProps) {
  const [format, setFormat] = useState<'ig_story' | 'x_post'>('ig_story');
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const caption = `Locked in my targets on Fixate — paired pinboard wallpapers for my phone and MacBook.`.trim();

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadShareGraphic(board, format);
    } finally {
      setDownloading(false);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="glass-panel relative w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
          aria-label="Close share dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-zinc-700">
          <Share2 className="h-4 w-4" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
            Share Graphic
          </span>
        </div>

        <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-zinc-900">
          Post your board
        </h3>
        <p className="mt-1 text-sm text-zinc-600">
          Export a clean graphic showcasing both your MacBook and phone pinboards.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setFormat('ig_story')}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-semibold transition ${
              format === 'ig_story'
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-900/10 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>Instagram Story</span>
            <span className="font-mono text-[10px] opacity-75 tabular-nums">1080 × 1920</span>
          </button>
          <button
            type="button"
            onClick={() => setFormat('x_post')}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-semibold transition ${
              format === 'x_post'
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-900/10 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Monitor className="h-4 w-4" />
            <span>X Post</span>
            <span className="font-mono text-[10px] opacity-75 tabular-nums">1200 × 675</span>
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-zinc-900/8 bg-white/70 p-3">
          <p className="text-xs leading-relaxed text-zinc-700">{caption}</p>
          <button
            type="button"
            onClick={handleCopy}
            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-900 hover:underline"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Caption copied' : 'Copy caption'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Rendering graphic...' : 'Download social graphic'}</span>
        </button>
      </div>
    </div>
  );
}
