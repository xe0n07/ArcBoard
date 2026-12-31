import { Check, Lock } from 'lucide-react';
import {
  ALL_ACCESS_PRICE_USD,
  STARTER_EXPORT_LIMIT,
  type EntitlementState,
} from '../utils/entitlement';

interface PricingSectionProps {
  entitlement: EntitlementState;
  onUnlockClick: () => void;
}

export function PricingSection({ entitlement, onUnlockClick }: PricingSectionProps) {
  const isUnlockedAll = entitlement.tier === 'all_access';

  return (
    <section id="pricing" className="w-full bg-white dark:bg-[#161513]">
      <div className="grid w-full border-b border-zinc-950/12 dark:border-zinc-800 lg:grid-cols-12">
        <div className="flex items-start border-b border-zinc-950/10 px-5 py-10 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-14 xl:px-16">
          <span className="font-mono text-xs font-semibold tracking-[0.14em] text-zinc-500 tabular-nums dark:text-zinc-400">
            05 / PRICING
          </span>
        </div>

        <div className="px-5 py-10 sm:px-8 lg:col-span-9 lg:px-12 lg:py-14 xl:px-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.5rem]">
                One simple payment. Full access.
              </h2>
              <p className="mt-2 max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
                Try the studio with {STARTER_EXPORT_LIMIT} starter downloads, or pay ${ALL_ACCESS_PRICE_USD.toFixed(2)} once to unlock every layout, surface, and export permanently.
              </p>
            </div>
            {isUnlockedAll && (
              <span className="inline-flex w-fit items-center gap-1.5 bg-zinc-950 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white dark:bg-[#f5f2ec] dark:text-[#141311]">
                <Check className="h-3 w-3" />
                <span>Full access active</span>
              </span>
            )}
          </div>

          <div className="mt-8 grid divide-y divide-zinc-950/12 border border-zinc-950/15 dark:divide-zinc-800 dark:border-zinc-700 md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* Starter */}
            <div className="flex flex-col justify-between bg-[#fafaf8] p-6 dark:bg-[#1a1816] sm:p-8">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                  Starter
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-extrabold tracking-tight text-zinc-950 tabular-nums dark:text-[#f5f2ec]">
                    $0
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">/ preview &amp; try</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Pinboard layout (Gallery White &amp; Charcoal Grid)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Up to {STARTER_EXPORT_LIMIT} full-resolution board downloads</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Live preview of all 4 layouts &amp; 8 surfaces</span>
                  </li>
                </ul>
              </div>
              <a
                href="#studio"
                className="mt-7 inline-flex items-center justify-center border border-zinc-950/20 bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:hover:bg-zinc-800"
              >
                Open studio
              </a>
            </div>

            {/* Full Access $2.99 */}
            <div className="flex flex-col justify-between bg-zinc-950 p-6 text-white dark:bg-[#f5f2ec] dark:text-[#141311] sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">
                    Full Access · 2027
                  </span>
                  <span className="border border-white/25 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider dark:border-black/20">
                    One payment
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums">
                    ${ALL_ACCESS_PRICE_USD.toFixed(2)}
                  </span>
                  <span className="text-xs opacity-70">/ one-time · forever</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs opacity-90">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>All 4 layouts: Pinboard, Scrapbook, Mood Wall, Gallery Frame</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>All 8 studio surfaces &amp; grids unlocked</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Unlimited Phone HD, Laptop HD, Landscape PDF &amp; social exports</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Linked to your Google account — sign back in anytime</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={isUnlockedAll}
                onClick={onUnlockClick}
                className="mt-7 inline-flex items-center justify-center gap-1.5 bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-60 dark:bg-[#141311] dark:text-[#f5f2ec] dark:hover:bg-zinc-800"
              >
                {isUnlockedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Full access unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>Unlock everything · ${ALL_ACCESS_PRICE_USD.toFixed(2)}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
