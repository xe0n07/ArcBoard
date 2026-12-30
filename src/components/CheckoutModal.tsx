import {
  CheckCircle2,
  CreditCard,
  Laptop,
  Lock,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { BoardThemeId } from '../types';
import { isValidEmail } from '../utils/boardLogic';

interface CheckoutModalProps {
  isOpen: boolean;
  theme: BoardThemeId;
  boardTitle: string;
  onClose: () => void;
  onUnlockSuccess: (email: string) => void;
}

export function CheckoutModal({
  isOpen,
  theme,
  boardTitle,
  onClose,
  onUnlockSuccess,
}: CheckoutModalProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreviewNotice(null);
    if (!isValidEmail(email)) {
      setError('Enter a valid email address for your receipt.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/checkout/dodo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: boardTitle || 'Fixate Creator',
          theme,
        }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        checkoutUrl?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to start checkout. Please try again.');
        return;
      }
      if (data.configured && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setPreviewNotice(
        data.message ||
          'Live Dodo Payments keys are not set yet. You can unlock the Dual HD preview now to test exports.'
      );
    } catch {
      setError('Connection issue while reaching checkout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="glass-panel relative w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
          aria-label="Close checkout"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-zinc-700">
          <Sparkles className="h-4 w-4 text-amber-600" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
            Dual HD Pack
          </span>
        </div>

        <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-zinc-900">
          Unlock clean wallpapers
        </h3>
        <p className="mt-1 text-sm text-zinc-600">
          One-time <span className="font-semibold text-zinc-900 tabular-nums">$1.99</span> via Dodo Payments. Removes the preview watermark for both devices.
        </p>

        <div className="mt-4 space-y-2 rounded-2xl border border-zinc-900/8 bg-white/70 p-3.5 text-sm text-zinc-800">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-zinc-900" />
            <span>Phone Lock Screen · <span className="font-mono text-xs tabular-nums">1206 × 2622</span></span>
          </div>
          <div className="flex items-center gap-2.5">
            <Laptop className="h-4 w-4 text-zinc-900" />
            <span>MacBook Desktop · <span className="font-mono text-xs tabular-nums">2560 × 1440</span></span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>Zero watermark · crisp retina PNGs</span>
          </div>
        </div>

        <form onSubmit={handleCheckout} className="mt-5 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-700">
              Receipt email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="you@domain.com"
              className="w-full rounded-xl border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          {previewNotice && (
            <div className="space-y-2.5 rounded-2xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-900">
              <p>{previewNotice}</p>
              <button
                type="button"
                onClick={() => onUnlockSuccess(email.trim() || 'preview@fixate.app')}
                className="w-full rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
              >
                Unlock HD Preview (Test Mode)
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            <CreditCard className="h-4 w-4" />
            <span>{loading ? 'Starting checkout...' : 'Continue to Dodo Payments · $1.99'}</span>
          </button>
        </form>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
          <Lock className="h-3 w-3" />
          <span>No account required · secure checkout</span>
        </p>
      </div>
    </div>
  );
}
