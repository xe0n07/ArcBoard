import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ALL_ACCESS_PRICE_USD,
  STARTER_EXPORT_LIMIT,
  type EntitlementState,
} from '../utils/entitlement';

export interface CheckoutConfigResponse {
  provider: string;
  configured: boolean;
  webhookConfigured: boolean;
  mode: 'live_mode' | 'test_mode';
  starterExportLimit: number;
}

interface PaywallModalProps {
  isOpen: boolean;
  reason: 'limit_reached' | 'locked_style' | 'locked_theme' | 'manual' | 'buy_bundle';
  boardStyle: string;
  boardStyleLabel: string;
  theme: string;
  themeLabel: string;
  downloadsUsed: number;
  config: CheckoutConfigResponse | null;
  user: User | null;
  signingIn: boolean;
  onSignIn: () => Promise<User | null>;
  onClose: () => void;
  onUnlocked: (entitlement: EntitlementState, token?: string) => void;
}

const FULL_ACCESS_PERKS = [
  {
    title: 'All 4 board layouts unlocked',
    detail: 'Pinboard, Scrapbook, Mood Wall, and Gallery Frame for phone & laptop.',
  },
  {
    title: 'All 8 studio surfaces & grids',
    detail: 'Gallery White, Charcoal, Obsidian, Cutting Mat, Linen, Cork, Terracotta, and Oxblood.',
  },
  {
    title: 'Unlimited HD & print exports',
    detail: 'Phone Lock Screen (1206×2622), Laptop HD (2560×1440), and Landscape A4 PDF.',
  },
  {
    title: 'Social posts & blurred teasers',
    detail: 'Instagram Story, X Post & Carousel, plus Smear, Frosted, and Pixel reveal exports.',
  },
  {
    title: 'Permanent account unlock',
    detail: 'One-time $2.99 payment tied to your Google sign-in — return months later with zero hassle.',
  },
];

function getReasonCopy(
  reason: PaywallModalProps['reason'],
  boardStyleLabel: string,
  themeLabel: string
): { eyebrow: string; title: string; subtitle: string } {
  if (reason === 'limit_reached') {
    return {
      eyebrow: `Starter limit reached · ${STARTER_EXPORT_LIMIT}/${STARTER_EXPORT_LIMIT} used`,
      title: 'Unlock full access for $2.99.',
      subtitle:
        'Pay once via Dodo Payments to remove all export limits and unlock every layout and surface permanently.',
    };
  }
  if (reason === 'locked_style') {
    return {
      eyebrow: `Locked layout · ${boardStyleLabel}`,
      title: `Unlock ${boardStyleLabel} & everything for $2.99.`,
      subtitle:
        'One payment lifts every restriction across all 4 layouts, 8 surfaces, and unlimited HD downloads.',
    };
  }
  if (reason === 'locked_theme') {
    return {
      eyebrow: `Locked surface · ${themeLabel}`,
      title: `Unlock ${themeLabel} & everything for $2.99.`,
      subtitle:
        'One payment unlocks all 8 studio surfaces, all 4 layouts, and unlimited HD downloads.',
    };
  }
  if (reason === 'buy_bundle') {
    return {
      eyebrow: `One-time payment · $${ALL_ACCESS_PRICE_USD.toFixed(2)}`,
      title: 'What you unlock after paying $2.99.',
      subtitle:
        'Pay once via Dodo Payments and sign in with Google so your access stays ready whenever you return.',
    };
  }
  return {
    eyebrow: `ArcBoard Full Access · $${ALL_ACCESS_PRICE_USD.toFixed(2)}`,
    title: 'One payment. Everything unlocked.',
    subtitle:
      'No subscription, no tiers to compare — pay $2.99 once via Dodo Payments and you are done.',
  };
}

export function PaywallModal({
  isOpen,
  reason,
  boardStyle,
  boardStyleLabel,
  theme,
  themeLabel,
  downloadsUsed,
  config,
  user,
  signingIn,
  onSignIn,
  onClose,
  onUnlocked,
}: PaywallModalProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<'checkout' | 'restore'>('checkout');
  const [step, setStep] = useState<'benefits' | 'payment'>(
    reason === 'buy_bundle' ? 'benefits' : 'payment'
  );
  const [restoreEmail, setRestoreEmail] = useState('');
  const [restorePaymentId, setRestorePaymentId] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setRestoreMessage(null);
      setMode('checkout');
      setStep(reason === 'buy_bundle' ? 'benefits' : 'payment');
      if (user?.email) {
        setEmail(user.email);
        setRestoreEmail(user.email);
      }
      if (user?.displayName) {
        setName(user.displayName);
      }
    }
  }, [isOpen, reason, user]);

  if (!isOpen) return null;

  const copy = getReasonCopy(reason, boardStyleLabel, themeLabel);
  const bundleAvailable = Boolean(config?.configured);

  const handleGoogleSignIn = async () => {
    setError(null);
    const signedInUser = await onSignIn();
    if (signedInUser) {
      if (signedInUser.email) {
        setEmail(signedInUser.email);
        setRestoreEmail(signedInUser.email);
      }
      if (signedInUser.displayName) {
        setName(signedInUser.displayName);
      }
    }
  };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Enter a valid email address for your Dodo Payments receipt.');
      return;
    }

    setSubmitting(true);
    try {
      const firebaseIdToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await fetch('/api/checkout/dodo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          name: name.trim() || 'ArcBoard Creator',
          boardStyle,
          theme,
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        checkoutUrl?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.checkoutUrl) {
        setError(data?.error || 'Could not start checkout. Please try again.');
        return;
      }

      const parsed = new URL(data.checkoutUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setError('Invalid checkout link received from payment provider.');
        return;
      }
      window.location.href = parsed.toString();
    } catch {
      setError('Network error starting checkout. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestore = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRestoreMessage(null);
    const trimmedEmail = restoreEmail.trim();
    const trimmedId = restorePaymentId.trim();
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail) ||
      !/^[a-zA-Z0-9_-]{6,80}$/.test(trimmedId)
    ) {
      setError('Enter the receipt email and payment ID (e.g. pay_...) from your Dodo email.');
      return;
    }

    setRestoring(true);
    try {
      const res = await fetch('/api/license/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          paymentId: trimmedId,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        verified?: boolean;
        token?: string;
        entitlement?: EntitlementState;
        error?: string;
      } | null;

      if (!res.ok || !data?.verified || !data.entitlement) {
        setError(data?.error || 'No matching completed purchase found.');
        return;
      }

      setRestoreMessage('Purchase verified. Full access unlocked.');
      onUnlocked(data.entitlement, data.token);
      window.setTimeout(() => onClose(), 550);
    } catch {
      setError('Could not reach verification server. Please try again.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock ArcBoard Full Access"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto border border-zinc-950/20 bg-white text-zinc-950 shadow-2xl dark:border-zinc-700 dark:bg-[#1a1816] dark:text-[#f5f2ec]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-950/12 px-5 py-4 dark:border-zinc-800 sm:px-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              <Lock className="h-3 w-3" />
              <span>{copy.eyebrow}</span>
            </div>
            <h3 className="mt-1 font-display text-2xl font-extrabold tracking-tight">
              {copy.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center border border-zinc-950/15 text-zinc-700 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-950/10 bg-[#fafaf8] px-5 dark:border-zinc-800 dark:bg-[#141311] sm:px-6">
          <button
            type="button"
            onClick={() => {
              setMode('checkout');
              setError(null);
            }}
            className={`border-b-2 py-2.5 pr-5 text-xs font-bold transition ${
              mode === 'checkout'
                ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            {reason === 'buy_bundle'
              ? step === 'benefits'
                ? '1. What you get'
                : '2. Payment'
              : `Full Access · $${ALL_ACCESS_PRICE_USD.toFixed(2)}`}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('restore');
              setError(null);
            }}
            className={`border-b-2 px-5 py-2.5 text-xs font-bold transition ${
              mode === 'restore'
                ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Restore purchase
          </button>
        </div>

        {mode === 'checkout' ? (
          step === 'benefits' ? (
            <div className="space-y-5 px-5 py-5 sm:px-6">
              <div className="border border-zinc-950/15 bg-[#fafaf8] p-4 dark:border-zinc-700 dark:bg-[#141311]">
                <div className="flex items-baseline justify-between gap-3 border-b border-zinc-950/10 pb-3 dark:border-zinc-800">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                      Included with your payment
                    </div>
                    <div className="mt-0.5 font-display text-lg font-extrabold">
                      ArcBoard Full Access
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-extrabold tabular-nums">
                      ${ALL_ACCESS_PRICE_USD.toFixed(2)}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      one-time
                    </div>
                  </div>
                </div>

                <ul className="mt-3.5 space-y-2.5">
                  {FULL_ACCESS_PERKS.map((perk) => (
                    <li key={perk.title} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug">{perk.title}</div>
                        <div className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
                          {perk.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('payment');
                  }}
                  className="flex w-full items-center justify-center gap-2 bg-zinc-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
                >
                  <span>Proceed to payment · ${ALL_ACCESS_PRICE_USD.toFixed(2)}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Processed securely by Dodo Payments</span>
                  </span>
                  <span className="font-mono">No recurring fees</span>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckout} className="space-y-4 px-5 py-5 sm:px-6">
              {reason === 'buy_bundle' && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('benefits');
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back to what&apos;s included</span>
                </button>
              )}

              {/* Single summary strip */}
              <div className="flex items-center justify-between border border-zinc-950 bg-zinc-950 px-4 py-3 text-white dark:border-white dark:bg-[#f5f2ec] dark:text-[#141311]">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] opacity-75">
                    One-time unlock · everything included
                  </div>
                  <div className="font-display text-base font-extrabold">
                    ArcBoard Full Access (2027)
                  </div>
                </div>
                <div className="font-display text-2xl font-extrabold tabular-nums">
                  ${ALL_ACCESS_PRICE_USD.toFixed(2)}
                </div>
              </div>

              {/* Google sign-in link so returning months later restores automatically */}
              {user ? (
                <div className="flex items-center justify-between gap-2 border border-zinc-950/15 bg-[#fafaf8] px-3.5 py-2.5 text-xs dark:border-zinc-700 dark:bg-[#141311]">
                  <div className="min-w-0">
                    <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                      Linked account
                    </div>
                    <div className="truncate font-semibold">{user.email}</div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    <Check className="h-3 w-3" />
                    <span>Saved</span>
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2 border border-zinc-950/15 bg-[#fafaf8] px-3.5 py-3 dark:border-zinc-700 dark:bg-[#141311] sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
                    <strong className="text-zinc-950 dark:text-white">Recommended:</strong> Sign in with Google so you can come back months later and keep access automatically.
                  </div>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={handleGoogleSignIn}
                    className="inline-flex shrink-0 items-center justify-center border border-zinc-950/20 bg-white px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-600 dark:bg-[#1f1d1a] dark:text-[#f5f2ec] dark:hover:bg-zinc-800"
                  >
                    {signingIn ? 'Signing in...' : 'Sign in with Google'}
                  </button>
                </div>
              )}

              {/* Email & Name */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    Receipt email *
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    autoComplete="email"
                    className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    Name (optional)
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    maxLength={80}
                    className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-white"
                  />
                </label>
              </div>

              {!bundleAvailable && (
                <div className="border border-zinc-950/15 bg-[#fafaf8] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-700 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-300">
                  <strong>Dodo Payments setup needed:</strong> Add{' '}
                  <code className="font-mono text-[10px]">DODO_PAYMENTS_API_KEY</code> and{' '}
                  <code className="font-mono text-[10px]">DODO_PAYMENTS_PRODUCT_ID_BUNDLE</code>{' '}
                  in server Secrets to turn on live checkout.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="border border-red-700/30 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-900 dark:border-red-400/30 dark:bg-red-950/40 dark:text-red-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 bg-zinc-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
              >
                <span>
                  {submitting
                    ? 'Connecting to Dodo Payments...'
                    : `Pay $${ALL_ACCESS_PRICE_USD.toFixed(2)} with Dodo Payments`}
                </span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Secure checkout powered by Dodo Payments</span>
                </span>
                <span className="font-mono tabular-nums">
                  Starter exports used: {downloadsUsed}/{STARTER_EXPORT_LIMIT}
                </span>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleRestore} className="space-y-4 px-5 py-5 sm:px-6">
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Sign in with the Google account you used to pay and your access restores automatically. Paid with a different email? Enter your receipt email and Dodo Payment ID (e.g.{' '}
              <code className="font-mono text-[11px]">pay_...</code>).
            </p>

            {!user && (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="flex w-full items-center justify-center border border-zinc-950/20 bg-[#fafaf8] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:hover:bg-zinc-800"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google to auto-restore'}
              </button>
            )}

            <div className="grid gap-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                  Receipt email
                </span>
                <input
                  type="email"
                  required
                  value={restoreEmail}
                  onChange={(e) => setRestoreEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-white"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                  Dodo Payment ID
                </span>
                <input
                  type="text"
                  required
                  value={restorePaymentId}
                  onChange={(e) => setRestorePaymentId(e.target.value)}
                  placeholder="pay_0abc123..."
                  className="w-full border border-zinc-950/20 bg-white px-3 py-2 font-mono text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-white"
                />
              </label>
            </div>

            {error && (
              <div
                role="alert"
                className="border border-red-700/30 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-900 dark:border-red-400/30 dark:bg-red-950/40 dark:text-red-200"
              >
                {error}
              </div>
            )}

            {restoreMessage && (
              <div className="border border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200">
                {restoreMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={restoring}
              className="flex w-full items-center justify-center bg-zinc-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              {restoring ? 'Verifying receipt...' : 'Verify & restore access'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
