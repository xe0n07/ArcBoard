import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Briefcase,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Heart,
  Landmark,
  Plane,
  Wand2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  BOARD_STYLES,
  ONBOARDING_GOALS,
  SCRAPBOOK_THEMES,
  THEMES,
  type OnboardingGroupId,
} from '../data/presets';
import type { BoardStyleId, BoardThemeId, GoalItem, ScrapbookThemeId } from '../types';
import { createGoalItem, sanitizeBoardTitle } from '../utils/boardLogic';

interface OnboardingWizardProps {
  initialTheme: BoardThemeId;
  initialBoardStyle: BoardStyleId;
  initialScrapbookTheme?: ScrapbookThemeId;
  initialTitle: string;
  onGenerateBoard: (payload: {
    title: string;
    boardStyle: BoardStyleId;
    theme: BoardThemeId;
    scrapbookTheme?: ScrapbookThemeId;
    goals: GoalItem[];
  }) => void;
}

const GROUPS: Array<{
  id: OnboardingGroupId;
  icon: typeof Landmark;
  hint: string;
}> = [
  { id: 'Loans & Money', icon: Landmark, hint: 'Student loans, debt, reserves' },
  { id: 'Cars & Home', icon: Car, hint: 'Dream keys, loft, workspace' },
  { id: 'Flights & Travel', icon: Plane, hint: 'Kyoto, coast drives, flights' },
  { id: 'Fitness & Wellness', icon: Dumbbell, hint: 'Marathons, steps, deep sleep' },
  { id: 'Career & Build', icon: Briefcase, hint: 'Side projects, raises, output' },
  { id: 'Mind & Habits', icon: Brain, hint: 'Books, analog mornings, pages' },
  { id: 'Love & Social', icon: Heart, hint: 'Dinners, offline Sundays, family' },
];

export function OnboardingWizard({
  initialTheme,
  initialBoardStyle,
  initialScrapbookTheme = 'vintage_linen',
  initialTitle,
  onGenerateBoard,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'ob-student-loan',
    'ob-car',
    'ob-kyoto',
    'ob-marathon',
    'ob-home-loan',
    'ob-books',
  ]);
  const [pickedStyle, setPickedStyle] = useState<BoardStyleId>(initialBoardStyle);
  const [pickedTheme, setPickedTheme] = useState<BoardThemeId>(initialTheme);
  const [pickedScrapbookTheme, setPickedScrapbookTheme] = useState<ScrapbookThemeId>(
    initialScrapbookTheme
  );
  const [pickedTitle, setPickedTitle] = useState(initialTitle || '2027 Goals');
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const trackRef = useRef<HTMLDivElement>(null);

  const syncScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    const firstCard = el.querySelector<HTMLElement>('[data-group-card]');
    if (firstCard) {
      const stepWidth = firstCard.offsetWidth;
      const nextIdx = Math.round(el.scrollLeft / stepWidth);
      setActiveIndex(Math.max(0, Math.min(GROUPS.length - 1, nextIdx)));
    }
  };

  useEffect(() => {
    syncScrollState();
    window.addEventListener('resize', syncScrollState);
    return () => window.removeEventListener('resize', syncScrollState);
  }, [step]);

  const scrollTrackBy = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('[data-group-card]');
    const distance = firstCard ? firstCard.offsetWidth : 340;
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const scrollToGroup = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>('[data-group-card]');
    const target = cards[idx];
    if (target) {
      el.scrollTo({ left: target.offsetLeft - el.offsetLeft, behavior: 'smooth' });
    }
  };

  const toggleGoal = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : prev.length < 21
        ? [...prev, id]
        : prev
    );
  };

  const handleGenerate = () => {
    const chosen = ONBOARDING_GOALS.filter((g) => selectedIds.includes(g.id));
    const generatedGoals: GoalItem[] = chosen.map((item, idx) =>
      createGoalItem({
        title: item.title,
        date: item.date,
        bucket: item.bucket,
        style: item.style,
        pinColor: item.pinColor,
        noteTint: item.noteTint,
        metric: item.metric,
        subtitle: item.subtitle,
        imageUrl: item.imageUrl,
        existingCount: idx,
      })
    );
    onGenerateBoard({
      title:
        sanitizeBoardTitle(pickedTitle) ||
        (pickedStyle === 'scrapbook' ? 'Travel Diaries' : '2027 Goals'),
      boardStyle: pickedStyle,
      theme: pickedTheme,
      scrapbookTheme: pickedScrapbookTheme,
      goals: generatedGoals,
    });
  };

  return (
    <section
      id="quick-build"
      className="w-full scroll-mt-16 border-y border-zinc-950/12 bg-white dark:border-zinc-800 dark:bg-[#161513]"
    >
      <div className="grid w-full border-b border-zinc-950/10 dark:border-zinc-800 lg:grid-cols-12">
        <div className="flex flex-col gap-1.5 border-b border-zinc-950/10 px-5 py-7 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-9 xl:px-16">
          <div className="flex items-center justify-between gap-3">
            <span className="whitespace-nowrap font-mono text-xs font-semibold tracking-[0.14em] text-amber-700 tabular-nums dark:text-amber-400">
              01 / QUICK START
            </span>
            <span className="whitespace-nowrap font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              {selectedIds.length} picked
            </span>
          </div>
          <span className="whitespace-nowrap font-mono text-[11px] font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            Step {step} of 2
          </span>
        </div>

        <div className="flex flex-col justify-between gap-5 px-5 py-7 sm:px-8 md:flex-row md:items-end lg:col-span-9 lg:px-12 lg:py-9 xl:px-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.65rem]">
              {step === 1
                ? 'Choose the goals you want visible every day.'
                : 'Pick a layout style, surface, and board title.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
              {step === 1
                ? 'Seven categories covering money, travel, cars, fitness, career, habits, and people. Add even more inside the studio.'
                : 'Choose Pinboard, Scrapbook, Mood Wall, or Gallery Frame. You can switch anytime and keep every goal.'}
            </p>
          </div>

          {step === 1 && (
            <div className="flex shrink-0 items-center border border-zinc-950/15 dark:border-zinc-700">
              <button
                type="button"
                onClick={() => scrollTrackBy(-1)}
                disabled={!canScrollLeft}
                aria-label="Previous resolution categories"
                className="flex h-10 w-10 items-center justify-center border-r border-zinc-950/15 bg-white text-zinc-950 transition hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrackBy(1)}
                disabled={!canScrollRight}
                aria-label="Next resolution categories"
                className="flex h-10 w-10 items-center justify-center bg-white text-zinc-950 transition hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Crisp hairline step indicator */}
      <div className="h-[2px] w-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full bg-zinc-950 transition-all duration-500 ease-out dark:bg-[#f5f2ec]"
          style={{ width: step === 1 ? '50%' : '100%' }}
        />
      </div>

      {step === 1 ? (
        <div>
          <div
            ref={trackRef}
            onScroll={syncScrollState}
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto border-b border-zinc-950/10 scroll-smooth dark:border-zinc-800"
          >
            {GROUPS.map(({ id, icon: GroupIcon, hint }, index) => {
              const items = ONBOARDING_GOALS.filter((g) => g.group === id);
              return (
                <div
                  key={id}
                  data-group-card
                  className="w-[84%] shrink-0 snap-start border-r border-zinc-950/10 bg-[#fafaf8] p-6 transition hover:bg-white dark:border-zinc-800 dark:bg-[#1a1816] dark:hover:bg-[#201e1b] sm:w-[46%] lg:w-[31%] xl:w-[24.5%]"
                >
                  <div className="flex items-start justify-between gap-2 pb-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-zinc-950 dark:text-[#f5f2ec]">
                        <GroupIcon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                        <h3 className="truncate font-display text-sm font-bold tracking-tight">
                          {id}
                        </h3>
                      </div>
                      <p className="mt-1 truncate text-xs text-zinc-600 dark:text-zinc-300">{hint}</p>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-300">
                      0{index + 1}
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-950/10 border-t border-zinc-950/10 dark:divide-zinc-800 dark:border-zinc-800">
                    {items.map((option) => {
                      const active = selectedIds.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => toggleGoal(option.id)}
                          className={`flex w-full items-center justify-between gap-3 py-3 text-left transition ${
                            active
                              ? 'bg-zinc-950 px-3 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                              : 'px-1 text-zinc-900 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-[#282521]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">{option.label}</div>
                            <div
                              className={`truncate font-mono text-[11px] ${
                                active ? 'text-zinc-200 dark:text-zinc-700' : 'text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              {option.metric || option.subtitle}
                            </div>
                          </div>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                              active
                                ? 'border-white bg-white text-zinc-950 dark:border-[#141311] dark:bg-[#141311] dark:text-[#f5f2ec]'
                                : 'border-zinc-400 bg-transparent dark:border-zinc-600'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-12 xl:px-16">
            <div className="flex flex-wrap items-center gap-1.5">
              {GROUPS.map((g, idx) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => scrollToGroup(idx)}
                  aria-label={`Jump to ${g.id}`}
                  className={`h-1.5 transition-all ${
                    activeIndex === idx
                      ? 'w-8 bg-zinc-950 dark:bg-[#f5f2ec]'
                      : 'w-2 bg-zinc-300 hover:bg-zinc-500 dark:bg-zinc-700 dark:hover:bg-zinc-500'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="cta-attention-hop inline-flex items-center gap-2 bg-zinc-950 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              <span>Next: Pick style</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* Board Style Selector */}
          <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 border-b border-zinc-950/10 dark:divide-zinc-800 dark:border-zinc-800 sm:grid-cols-4">
            {BOARD_STYLES.map((style) => {
              const active = pickedStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    setPickedStyle(style.id);
                    const upper = pickedTitle.trim().toUpperCase();
                    const isAuto =
                      !upper ||
                      upper === 'LOCK IN' ||
                      upper === '2027 GOALS' ||
                      upper === 'TRAVEL DIARIES';
                    if (isAuto) {
                      if (style.id === 'scrapbook') setPickedTitle('Travel Diaries');
                      else if (style.id === 'pinboard') setPickedTitle('2027 Goals');
                    }
                  }}
                  className={`flex flex-col items-start gap-1.5 p-5 text-left transition ${
                    active
                      ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                      : 'bg-[#fafaf8] text-zinc-950 hover:bg-white dark:bg-[#1a1816] dark:text-[#f5f2ec] dark:hover:bg-[#22201d]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-display text-sm font-extrabold">{style.shortLabel}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />}
                  </div>
                  <span
                    className={`text-[11px] leading-snug ${
                      active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {style.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid border-b border-zinc-950/10 dark:border-zinc-800 lg:grid-cols-12">
            {pickedStyle === 'scrapbook' ? (
              <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 dark:divide-zinc-800 sm:grid-cols-3 xl:grid-cols-4 lg:col-span-8 lg:border-r lg:border-zinc-950/10 dark:lg:border-zinc-800">
                {SCRAPBOOK_THEMES.map((t) => {
                  const active = pickedScrapbookTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPickedScrapbookTheme(t.id)}
                      className={`flex flex-col items-start gap-3 p-5 text-left transition ${
                        active
                          ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                          : 'bg-[#fafaf8] text-zinc-950 hover:bg-white dark:bg-[#1a1816] dark:text-[#f5f2ec] dark:hover:bg-[#22201d]'
                      }`}
                    >
                      <div
                        className={`h-14 w-full border ${
                          active ? 'border-white/30 dark:border-black/20' : 'border-black/15 dark:border-white/15'
                        } ${t.surfaceClass}`}
                      />
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold">{t.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 dark:divide-zinc-800 sm:grid-cols-4 lg:col-span-8 lg:border-r lg:border-zinc-950/10 dark:lg:border-zinc-800">
                {THEMES.map((t) => {
                  const active = pickedTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPickedTheme(t.id)}
                      className={`flex flex-col items-start gap-3 p-5 text-left transition ${
                        active
                          ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                          : 'bg-[#fafaf8] text-zinc-950 hover:bg-white dark:bg-[#1a1816] dark:text-[#f5f2ec] dark:hover:bg-[#22201d]'
                      }`}
                    >
                      <div
                        className={`h-14 w-full border ${
                          active ? 'border-white/30 dark:border-black/20' : 'border-black/15 dark:border-white/15'
                        } ${t.surfaceClass}`}
                      />
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold">{t.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col justify-between bg-[#fafaf8] p-6 dark:bg-[#1a1816] sm:p-8 lg:col-span-4">
              <div>
                <label
                  htmlFor="onboarding-board-title"
                  className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400"
                >
                  Board title
                </label>
                <input
                  id="onboarding-board-title"
                  type="text"
                  value={pickedTitle}
                  maxLength={32}
                  onChange={(e) => setPickedTitle(sanitizeBoardTitle(e.target.value))}
                  placeholder={pickedStyle === 'scrapbook' ? 'e.g. Travel Diaries' : 'e.g. 2027 Goals'}
                  className="mt-2 w-full border-b-2 border-zinc-950 bg-transparent px-0 py-2 font-display text-2xl font-extrabold text-zinc-950 outline-none placeholder:text-zinc-400 dark:border-[#f5f2ec] dark:text-[#f5f2ec]"
                />
                <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  All {selectedIds.length} selected goals arrange automatically onto both your phone and laptop wallpapers with a clear lock clock area.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8 lg:px-12 xl:px-16">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 border border-zinc-950/20 bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#2a2723]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to goals</span>
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 bg-zinc-950 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              <Wand2 className="h-4 w-4" />
              <span>Generate my ArcBoard</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
