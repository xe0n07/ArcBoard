import {
  ArrowUpRight,
  Briefcase,
  Compass,
  Dumbbell,
  Flame,
  GraduationCap,
  Landmark,
  Plane,
} from 'lucide-react';
import { useState } from 'react';
import {
  BOARD_STYLE_MAP,
  SCRAPBOOK_THEME_MAP,
  SHOWCASE_TEMPLATES,
  THEME_MAP,
} from '../data/presets';
import type { BoardState, GoalBucket, ShowcaseTemplate } from '../types';
import { BoardCanvas } from './BoardCanvas';

interface ShowcaseSectionProps {
  onUseTemplate: (template: ShowcaseTemplate) => void;
}

const FILTERS: Array<{ id: GoalBucket | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'student', label: 'Student' },
  { id: 'career', label: 'Career' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'travel', label: 'Travel' },
  { id: 'discipline', label: 'Discipline' },
];

function FilterIcon({ id }: { id: GoalBucket | 'all' }) {
  if (id === 'travel') return <Plane className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'fitness') return <Dumbbell className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'wealth') return <Landmark className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'student') return <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'career') return <Briefcase className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'discipline') return <Flame className="h-3.5 w-3.5" strokeWidth={1.8} />;
  return <Compass className="h-3.5 w-3.5" strokeWidth={1.8} />;
}

export function ShowcaseSection({ onUseTemplate }: ShowcaseSectionProps) {
  const [filter, setFilter] = useState<GoalBucket | 'all'>('all');

  const items =
    filter === 'all'
      ? SHOWCASE_TEMPLATES
      : SHOWCASE_TEMPLATES.filter((t) => t.bucket === filter);

  return (
    <section
      id="gallery"
      className="w-full scroll-mt-16 border-t border-zinc-950/12 bg-white dark:border-zinc-800 dark:bg-[#161513]"
    >
      <div className="grid w-full border-b border-zinc-950/10 dark:border-zinc-800 lg:grid-cols-12">
        <div className="flex items-start border-b border-zinc-950/10 px-5 py-7 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-9 xl:px-16">
          <span className="font-mono text-xs font-semibold tracking-[0.14em] text-violet-700 tabular-nums dark:text-violet-400">
            03 / STARTERS
          </span>
        </div>

        <div className="flex flex-col justify-between gap-5 px-5 py-7 sm:px-8 lg:col-span-9 lg:px-12 lg:py-9 xl:flex-row xl:items-end xl:px-16">
          <div className="max-w-lg">
            <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.65rem]">
              Starter templates to swap in.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
              Load any starter into the studio, replace the photos with your own, or switch board styles without losing a single goal.
            </p>
          </div>

          <div className="no-scrollbar flex w-full max-w-full shrink-0 items-center overflow-x-auto border border-zinc-950/15 dark:border-zinc-700 sm:inline-flex sm:w-auto xl:self-auto">
            {FILTERS.map((item, idx) => {
              const count =
                item.id === 'travel'
                  ? SHOWCASE_TEMPLATES.filter((t) => t.bucket === 'travel').length
                  : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold transition ${
                    idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                  } ${
                    filter === item.id
                      ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                      : 'bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:bg-[#1e1c19] dark:text-zinc-300 dark:hover:bg-[#2a2723] dark:hover:text-white'
                  }`}
                >
                  <FilterIcon id={item.id} />
                  <span>{item.label}</span>
                  {count !== null && (
                    <span className="font-mono text-[11px] opacity-65 tabular-nums">
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid w-full border-b border-zinc-950/12 dark:border-zinc-800 md:grid-cols-2 xl:grid-cols-3">
        {items.map((tpl, idx) => {
          const previewBoard: BoardState = {
            title: tpl.boardTitle,
            year: '2027',
            showTitle: true,
            titleStyle: 'plate',
            boardStyle: tpl.boardStyle,
            theme: tpl.theme,
            scrapbookTheme: tpl.scrapbookTheme,
            revealDate: '2027-12-31',
            goals: tpl.goals,
          };
          const theme = THEME_MAP[tpl.theme];
          const sbTheme =
            tpl.boardStyle === 'scrapbook'
              ? SCRAPBOOK_THEME_MAP[tpl.scrapbookTheme || 'vintage_linen']
              : null;
          const styleMeta = BOARD_STYLE_MAP[tpl.boardStyle];
          return (
            <article
              key={tpl.id}
              className="group flex flex-col border-b border-r border-zinc-950/10 bg-[#fafaf8] transition hover:bg-white dark:border-zinc-800 dark:bg-[#1a1816] dark:hover:bg-[#201e1b]"
            >
              <div className="flex items-end justify-between gap-4 border-b border-zinc-950/10 bg-[#f0f0ec] p-6 dark:border-zinc-800 dark:bg-[#24211e] sm:p-8">
                <div className="w-[70%] min-w-0">
                  <BoardCanvas board={previewBoard} device="laptop" previewMode="lock" />
                </div>
                <div className="w-[23%] shrink-0">
                  <BoardCanvas board={previewBoard} device="mobile" previewMode="lock" />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
                      {tpl.title}
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-medium text-sky-700 dark:text-sky-300">
                    {styleMeta.shortLabel}
                  </span>
                </div>

                <p className="mt-1.5 flex items-center gap-2 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 border border-black/20 dark:border-white/25"
                    style={{ background: sbTheme ? sbTheme.swatchGradient : theme.swatchGradient }}
                    aria-hidden="true"
                  />
                  <span>{sbTheme ? sbTheme.label : theme.label}</span>
                  <span>·</span>
                  <span>{tpl.goals.length} items</span>
                </p>

                <p className="mt-3 flex-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {tpl.summary}
                </p>

                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="mt-6 inline-flex w-full items-center justify-between border border-zinc-950/20 bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 transition group-hover:border-zinc-950 hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:group-hover:border-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  <span>Load starter in studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
