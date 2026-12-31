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
  ONBOARDING_GOALS,
  THEMES,
  type OnboardingGroupId,
} from '../data/presets';
import type { BoardThemeId, GoalItem } from '../types';
import { createGoalItem, sanitizeBoardTitle } from '../utils/boardLogic';

interface OnboardingWizardProps {
  initialTheme: BoardThemeId;
  initialTitle: string;
  onGenerateBoard: (payload: {
    title: string;
    theme: BoardThemeId;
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
  const [pickedTheme, setPickedTheme] = useState<BoardThemeId>(initialTheme);
  const [pickedTitle, setPickedTitle] = useState(initialTitle || 'LOCK IN');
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
      const stepWidth = firstCard.offsetWidth + 20;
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
    const distance = firstCard ? firstCard.offsetWidth + 20 : 340;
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
        : prev.length < 8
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
      title: sanitizeBoardTitle(pickedTitle) || 'LOCK IN',
      theme: pickedTheme,
      goals: generatedGoals,
    });
  };

  return (
    <section
      id="quick-build"
      className="w-full border-y border-zinc-900/10 bg-white px-5 py-16 sm:px-8 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Guided builder · {step} of 2
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
              {step === 1
                ? 'Tap the goals you want to lock in.'
                : 'Pick a background & generate your board.'}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-600 sm:text-base">
              {step === 1
                ? 'Browse 7 resolution categories — loans, cars, travel, fitness, career, mind & social — pick up to 8 goals.'
                : 'Choose a drafting grid or tactile pinboard surface, name your board, and export both HD wallpapers free.'}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-xs font-semibold text-zinc-700 tabular-nums">
              {selectedIds.length} / 8 selected
            </span>

            {step === 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollTrackBy(-1)}
                  disabled={!canScrollLeft}
                  aria-label="Previous resolution categories"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-900/15 bg-white text-zinc-900 transition hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrackBy(1)}
                  disabled={!canScrollRight}
                  aria-label="Next resolution categories"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-900/15 bg-white text-zinc-900 transition hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Crisp monochrome step progress bar */}
        <div className="mt-6 h-[3px] w-full overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full bg-zinc-950 transition-all duration-500 ease-out"
            style={{ width: step === 1 ? '50%' : '100%' }}
          />
        </div>

        {step === 1 ? (
          <div className="mt-8">
            <div
              ref={trackRef}
              onScroll={syncScrollState}
              className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3 scroll-smooth"
            >
              {GROUPS.map(({ id, icon: GroupIcon, hint }, index) => {
                const items = ONBOARDING_GOALS.filter((g) => g.group === id);
                return (
                  <div
                    key={id}
                    data-group-card
                    className="w-[82%] shrink-0 snap-start rounded-3xl border border-zinc-900/10 bg-[#fafaf8] p-5 transition hover:border-zinc-900/25 sm:w-[46%] lg:w-[31%] xl:w-[23.5%]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white">
                          <GroupIcon className="h-4 w-4" strokeWidth={1.9} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-sm font-bold text-zinc-950">
                            {id}
                          </h3>
                          <p className="truncate text-[11px] text-zinc-500">{hint}</p>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-medium text-zinc-400 tabular-nums">
                        0{index + 1}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      {items.map((option) => {
                        const active = selectedIds.includes(option.id);
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => toggleGoal(option.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 ${
                              active
                                ? 'border-zinc-950 bg-zinc-950 text-white shadow-sm'
                                : 'border-zinc-900/10 bg-white text-zinc-900 hover:-translate-y-0.5 hover:border-zinc-900/35'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold">{option.label}</div>
                              <div
                                className={`truncate font-mono text-[10px] ${
                                  active ? 'text-zinc-300' : 'text-zinc-500'
                                }`}
                              >
                                {option.metric || option.subtitle}
                              </div>
                            </div>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                active
                                  ? 'border-white/40 bg-white text-zinc-950'
                                  : 'border-zinc-300 bg-transparent'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" strokeWidth={2.8} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Category pagination indicators */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              {GROUPS.map((g, idx) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => scrollToGroup(idx)}
                  aria-label={`Jump to ${g.id}`}
                  className={`h-1.5 rounded-full transition-all ${
                    activeIndex === idx
                      ? 'w-7 bg-zinc-950'
                      : 'w-1.5 bg-zinc-300 hover:bg-zinc-500'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {THEMES.map((t) => {
                  const active = pickedTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPickedTheme(t.id)}
                      className={`group flex flex-col items-start gap-2.5 rounded-2xl border p-3 text-left transition-all duration-200 ${
                        active
                          ? 'border-zinc-950 bg-white ring-2 ring-zinc-950/15 shadow-md'
                          : 'border-zinc-900/10 bg-[#fafaf8] hover:-translate-y-0.5 hover:bg-white'
                      }`}
                    >
                      <div className={`h-14 w-full rounded-xl border border-black/10 ${t.surfaceClass}`} />
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-zinc-950">{t.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-zinc-950" strokeWidth={2.8} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-zinc-900/10 bg-[#fafaf8] p-6 lg:col-span-4">
              <div>
                <label
                  htmlFor="onboarding-board-title"
                  className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                >
                  Give your board a short title
                </label>
                <input
                  id="onboarding-board-title"
                  type="text"
                  value={pickedTitle}
                  maxLength={32}
                  onChange={(e) => setPickedTitle(sanitizeBoardTitle(e.target.value))}
                  placeholder="e.g. LOCK IN"
                  className="mt-2 w-full rounded-2xl border border-zinc-900/15 bg-white px-4 py-3 font-display text-xl font-extrabold text-zinc-950 outline-none focus:border-zinc-950"
                />
                <p className="mt-2 text-xs text-zinc-500">
                  We&apos;ll arrange all {selectedIds.length} selected goals cleanly onto both your MacBook and phone wallpapers.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 rounded-2xl border border-zinc-900/15 bg-white px-5 py-3 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to goals</span>
            </button>
          ) : (
            <div />
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="cta-attention-hop inline-flex items-center gap-2 rounded-2xl bg-zinc-950 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-black/20 transition hover:bg-zinc-800"
            >
              <span>Next: Pick surface</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-2xl bg-zinc-950 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-zinc-800"
            >
              <Wand2 className="h-4 w-4" />
              <span>Generate my ArcBoard</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
