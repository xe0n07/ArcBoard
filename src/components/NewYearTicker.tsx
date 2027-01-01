/**
 * Slim monochrome "breaking news" style Happy New Year 2027 ribbon
 * anchored directly below the sticky top navigation bar.
 */
const TICKER_ITEMS = [
  '🎉 Happy New Year 2027!',
  '🥂 Make this the year you actually build it',
  '📌 Phone & Laptop HD vision boards crafted on your device',
  '✨ Fresh canvas on every visit · Save your pins privately in this browser',
  '🎯 Dream it, pin it, reveal it in Dec 2027',
  '🎆 Happy New Year 2027 from ArcBoard',
];

function TickerTrack({ ariaHidden = false }: { ariaHidden?: boolean }) {
  return (
    <div
      className="new-year-ticker-group flex shrink-0 items-center gap-7 pr-7"
      aria-hidden={ariaHidden || undefined}
    >
      {TICKER_ITEMS.map((item, idx) => {
        const isNewYearGreeting = item.includes('Happy New Year');
        return (
          <span key={`${ariaHidden ? 'b' : 'a'}-${idx}`} className="inline-flex items-center gap-7 whitespace-nowrap">
            <span
              className={`text-[11px] tracking-[0.025em] sm:text-[11.5px] ${
                isNewYearGreeting ? 'font-extrabold' : 'font-semibold'
              }`}
            >
              {item}
            </span>
            <span className="inline-block h-1 w-1 rounded-full bg-current opacity-40" aria-hidden="true" />
          </span>
        );
      })}
    </div>
  );
}

export function NewYearTicker() {
  return (
    <div
      role="region"
      aria-label="New Year 2027 announcement"
      className="relative z-30 flex h-7 w-full items-center overflow-hidden border-b border-zinc-950/15 bg-zinc-950 text-[#f5f2ec] dark:border-zinc-700/80 dark:bg-[#f5f2ec] dark:text-[#141311] sm:h-[28px]"
    >
      <div className="relative z-10 flex h-full shrink-0 items-center gap-1 border-r border-white/15 bg-zinc-950 px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] dark:border-black/15 dark:bg-[#f5f2ec] sm:px-3">
        <span aria-hidden="true">🎆</span>
        <span>2027</span>
      </div>

      <div className="new-year-ticker-viewport relative flex min-w-0 flex-1 items-center overflow-hidden">
        <div className="new-year-ticker-track flex w-max items-center">
          <TickerTrack />
          <TickerTrack ariaHidden />
        </div>
      </div>
    </div>
  );
}
