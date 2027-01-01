import { useEffect, useState } from 'react';
import { NOTE_TINTS, PIN_COLORS } from '../data/presets';
import type { GoalItem } from '../types';
import {
  formatBadgeDate,
  formatDayMonthUpper,
  formatShortMonthYear,
  generateAirportCode,
} from '../utils/boardLogic';
import { generateCutoutStickerDataUrl, getCachedCutoutDataUrl } from '../utils/cutout';

interface GoalCardProps {
  goal: GoalItem;
  isSelected?: boolean;
  compact?: boolean;
}

export function GoalCard({ goal, isSelected = false, compact = false }: GoalCardProps) {
  const pin = PIN_COLORS[goal.pinColor] || PIN_COLORS.brass;
  const noteTint = NOTE_TINTS[goal.noteTint] || NOTE_TINTS.cream;
  const wantsCutout = goal.style === 'cutout' || goal.cutoutMode === 'cutout';
  const [cutoutUrl, setCutoutUrl] = useState<string | undefined>(() =>
    wantsCutout && goal.imageUrl ? getCachedCutoutDataUrl(goal.imageUrl) : undefined
  );

  useEffect(() => {
    let active = true;
    if (!wantsCutout || !goal.imageUrl) {
      setCutoutUrl(undefined);
      return;
    }
    const cached = getCachedCutoutDataUrl(goal.imageUrl);
    if (cached) {
      setCutoutUrl(cached);
      return;
    }
    void generateCutoutStickerDataUrl(goal.imageUrl).then((url) => {
      if (active && url) setCutoutUrl(url);
    });
    return () => {
      active = false;
    };
  }, [wantsCutout, goal.imageUrl]);

  const displayImageUrl = wantsCutout && cutoutUrl ? cutoutUrl : goal.imageUrl;

  const selectedRing = isSelected
    ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-transparent'
    : '';

  const pushpin = (
    <span
      className="pushpin-head pointer-events-none absolute left-1/2 top-1.5 z-20 h-3 w-3 -translate-x-1/2 rounded-full"
      style={{ background: pin.gradient }}
      aria-hidden="true"
    />
  );

  const reachedBadge = goal.reached ? (
    <span
      className="goal-reached-stamp pointer-events-none absolute right-1.5 top-2 z-30 rounded-[2px] border-[1.5px] border-emerald-800 bg-white/90 px-1.5 py-[1px] font-mono text-[6.5px] font-extrabold uppercase tracking-[0.14em] text-emerald-900 shadow-sm"
      style={{ transform: 'rotate(-8deg)' }}
    >
      Reached
    </span>
  ) : null;

  if (goal.style === 'cutout') {
    const stickerDrop = isSelected
      ? 'drop-shadow(0 0 0 #fbbf24) drop-shadow(0 12px 20px rgba(0,0,0,0.34)) drop-shadow(0 2px 3px rgba(0,0,0,0.22))'
      : 'drop-shadow(0 12px 20px rgba(0,0,0,0.28)) drop-shadow(0 3px 5px rgba(0,0,0,0.18)) drop-shadow(0 1px 0 rgba(255,255,255,0.4))';

    return (
      <div
        className={`relative flex select-none flex-col items-center ${
          compact ? 'w-[126px]' : 'w-[136px]'
        }`}
        style={{ filter: stickerDrop }}
      >
        {reachedBadge}
        <div className="relative flex w-full items-center justify-center">
          {cutoutUrl ? (
            <img
              src={cutoutUrl}
              alt=""
              draggable={false}
              className="max-h-[128px] w-auto max-w-full object-contain"
              style={{ filter: 'contrast(1.03) saturate(1.04)' }}
            />
          ) : goal.imageUrl ? (
            <div
              className={`relative overflow-hidden rounded-[20px] border-[5.5px] border-[#fdfbf6] bg-gradient-to-b from-[#fffefb] to-[#f2ece0] ring-1 ring-black/10 ${
                compact ? 'h-[100px] w-[108px]' : 'h-[110px] w-[116px]'
              }`}
            >
              <img
                src={goal.imageUrl}
                alt=""
                draggable={false}
                className="h-full w-full rounded-[14px] object-cover"
                style={{ filter: 'contrast(1.03) saturate(1.04)' }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[14px] bg-gradient-to-br from-white/18 via-transparent to-black/10"
              />
            </div>
          ) : (
            <div className="flex h-[90px] w-[106px] items-center justify-center rounded-[20px] border-[5.5px] border-[#fdfbf6] bg-gradient-to-b from-[#f7f4ec] to-[#ebe4d7] px-2 text-center text-zinc-900 ring-1 ring-black/10">
              <span className="font-display text-[13px] font-extrabold leading-tight">
                {goal.title}
              </span>
            </div>
          )}
        </div>
        {/* Tactile die-cut label tag seated flush under sticker */}
        <div className="-mt-3 z-20 max-w-full rounded-[6px] border-[2.5px] border-[#fdfbf6] bg-[#161513] px-2.5 py-0.5 text-center shadow-[0_3px_6px_rgba(0,0,0,0.28)] ring-1 ring-black/10">
          <div className="truncate font-display text-[9.5px] font-extrabold uppercase tracking-[0.02em] text-[#fdfbf6]">
            {goal.title}
          </div>
          <div className="truncate font-mono text-[6px] font-semibold uppercase tracking-[0.14em] text-amber-200/85 tabular-nums">
            {formatShortMonthYear(goal.date)}
          </div>
        </div>
      </div>
    );
  }

  if (goal.style === 'boarding') {
    const code = generateAirportCode(goal.title);
    return (
      <div
        className={`pinned-shadow relative select-none overflow-hidden rounded-[6px] bg-[#fbfaf6] text-zinc-900 ${selectedRing} ${
          compact ? 'w-[144px]' : 'w-[154px]'
        }`}
      >
        {reachedBadge}
        {pushpin}
        <div className="flex items-center justify-between bg-zinc-900 px-2.5 pb-1 pt-2 text-[7px] font-mono font-semibold tracking-wider text-zinc-100">
          <span>PASS</span>
          <span className="text-amber-300">{code}</span>
        </div>
        <div className="flex items-center gap-2 p-2">
          {displayImageUrl && (
            <img
              src={displayImageUrl}
              alt=""
              draggable={false}
              className={`h-9 w-9 shrink-0 rounded-[3px] ${
                wantsCutout && cutoutUrl ? 'bg-zinc-100 object-contain p-0.5' : 'object-cover'
              }`}
            />
          )}
          <div className="min-w-0 text-left">
            <div
              className={`font-display font-extrabold uppercase leading-[1.08] tracking-[-0.02em] ${
                goal.title.length > 10 ? 'text-[10px]' : 'text-[11.5px]'
              }`}
            >
              {goal.title}
            </div>
            <div className="mt-0.5 truncate font-mono text-[7.5px] font-semibold text-zinc-500 tabular-nums">
              {formatBadgeDate(goal.date)}
            </div>
            <div className="mt-1 flex h-[6px] items-stretch gap-[1.5px] opacity-65">
              {[2, 1, 3, 1, 2, 1, 1, 3, 1, 2, 1].map((w, i) => (
                <span key={i} className="bg-zinc-900" style={{ width: `${w}px` }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (goal.style === 'poster' && goal.imageUrl) {
    return (
      <div
        className={`pinned-shadow relative select-none overflow-hidden rounded-[4px] bg-zinc-950 text-white ${selectedRing} ${
          compact ? 'h-[118px] w-[112px]' : 'h-[128px] w-[118px]'
        }`}
      >
        {reachedBadge}
        {pushpin}
        <img
          src={displayImageUrl}
          alt=""
          draggable={false}
          className={`h-full w-full ${
            wantsCutout && cutoutUrl ? 'bg-[#ebe8e1] object-contain p-1.5' : 'object-cover'
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-2 text-left">
          <div className="truncate font-display text-[11.5px] font-bold leading-tight text-white">
            {goal.title}
          </div>
          <div className="mt-0.5 font-mono text-[7.5px] uppercase tracking-wider text-zinc-200/85 tabular-nums">
            {formatShortMonthYear(goal.date)}
          </div>
        </div>
      </div>
    );
  }

  if (goal.style === 'bib') {
    const { day, month } = formatDayMonthUpper(goal.date);
    return (
      <div
        className={`pinned-shadow relative select-none overflow-hidden rounded-[4px] bg-[#fbfaf6] text-zinc-900 ${selectedRing} ${
          compact ? 'w-[122px]' : 'w-[128px]'
        }`}
      >
        {reachedBadge}
        {pushpin}
        <div className="relative h-[42px] overflow-hidden bg-zinc-900">
          {displayImageUrl && (
            <img
              src={displayImageUrl}
              alt=""
              draggable={false}
              className={`h-full w-full ${
                wantsCutout && cutoutUrl
                  ? 'object-contain p-0.5 opacity-95'
                  : 'object-cover opacity-75'
              }`}
            />
          )}
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-x-0 bottom-1 truncate px-2 text-center font-display text-[10px] font-extrabold uppercase tracking-wider text-white">
            {goal.title}
          </div>
        </div>
        <div className="px-2 pb-2 pt-1.5 text-center">
          <div className="font-display text-[22px] font-extrabold leading-none tracking-tight tabular-nums">
            {day} {month}
          </div>
          {goal.subtitle && (
            <div className="mt-0.5 truncate font-mono text-[7px] font-semibold uppercase tracking-wider text-zinc-500">
              {goal.subtitle}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (goal.style === 'plaque') {
    return (
      <div
        className={`pinned-shadow relative select-none rounded-[5px] bg-[#f2efe6] p-1.5 text-zinc-900 ${selectedRing} ${
          compact ? 'w-[130px]' : 'w-[138px]'
        }`}
      >
        {reachedBadge}
        {pushpin}
        <div className="rounded-[3px] border border-zinc-900/20 px-2.5 pb-2 pt-3 text-left">
          <div className="truncate font-mono text-[7.5px] font-semibold uppercase tracking-wider text-zinc-500">
            {goal.title}
          </div>
          <div className="mt-1 truncate font-display text-[20px] font-extrabold leading-none tracking-tight text-zinc-900 tabular-nums">
            {goal.metric || formatShortMonthYear(goal.date)}
          </div>
          <div className="mt-1 truncate font-mono text-[7px] font-medium uppercase tracking-wider text-zinc-500">
            {goal.subtitle || formatBadgeDate(goal.date)}
          </div>
        </div>
      </div>
    );
  }

  if (goal.style === 'note') {
    return (
      <div
        className={`pinned-shadow relative select-none rounded-[3px] px-2.5 pb-2.5 pt-5 text-center ${selectedRing} ${
          compact ? 'w-[116px]' : 'w-[122px]'
        }`}
        style={{ backgroundColor: noteTint.bg, color: noteTint.ink }}
      >
        {reachedBadge}
        {pushpin}
        <div
          className="text-[18px] font-bold leading-[1.05]"
          style={{ fontFamily: 'var(--font-hand)' }}
        >
          {goal.title}
        </div>
        {goal.subtitle && (
          <div
            className="mt-1 text-[11px] font-semibold leading-tight opacity-85"
            style={{ fontFamily: 'var(--font-hand)' }}
          >
            {goal.subtitle}
          </div>
        )}
        <div
          className="mx-auto mt-1.5 h-px w-10"
          style={{ backgroundColor: noteTint.rule }}
        />
        <div className="mt-1 font-mono text-[7px] font-semibold uppercase tracking-wider opacity-75 tabular-nums">
          {formatShortMonthYear(goal.date)}
        </div>
      </div>
    );
  }

  // Default: Polaroid print
  return (
    <div
      className={`pinned-shadow relative select-none rounded-[3px] bg-[#fbfaf6] p-1.5 pb-2 text-center text-zinc-900 ${selectedRing} ${
        compact ? 'w-[112px]' : 'w-[118px]'
      }`}
    >
      {reachedBadge}
      {pushpin}
      <div className={`overflow-hidden bg-zinc-200 ${compact ? 'h-[80px]' : 'h-[86px]'}`}>
        {displayImageUrl ? (
          <img
            src={displayImageUrl}
            alt=""
            draggable={false}
            className={`h-full w-full ${
              wantsCutout && cutoutUrl ? 'bg-[#ebe8e1] object-contain p-1' : 'object-cover'
            }`}
          />
        ) : null}
      </div>
      <div
        className="mt-1 truncate text-[15px] font-bold leading-none text-zinc-900"
        style={{ fontFamily: 'var(--font-hand)' }}
      >
        {goal.title}
      </div>
      <div className="mt-0.5 font-mono text-[7px] font-semibold uppercase tracking-wider text-zinc-500 tabular-nums">
        {formatShortMonthYear(goal.date)}
      </div>
    </div>
  );
}
