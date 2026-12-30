import { ArrowUpRight, Compass, Dumbbell, Flame, Landmark, Plane } from 'lucide-react';
import { useState } from 'react';
import { SHOWCASE_TEMPLATES, THEME_MAP } from '../data/presets';
import type { BoardState, GoalBucket, ShowcaseTemplate } from '../types';
import { BoardCanvas } from './BoardCanvas';

interface ShowcaseSectionProps {
  onUseTemplate: (template: ShowcaseTemplate) => void;
}

const FILTERS: Array<{ id: GoalBucket | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'discipline', label: 'Discipline' },
  { id: 'travel', label: 'Travel' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'wealth', label: 'Wealth' },
];

function FilterIcon({ id }: { id: GoalBucket | 'all' }) {
  if (id === 'travel') return <Plane className="h-3.5 w-3.5" strokeWidth={1.9} />;
  if (id === 'fitness') return <Dumbbell className="h-3.5 w-3.5" strokeWidth={1.9} />;
  if (id === 'wealth') return <Landmark className="h-3.5 w-3.5" strokeWidth={1.9} />;
  if (id === 'discipline') return <Flame className="h-3.5 w-3.5" strokeWidth={1.9} />;
  return <Compass className="h-3.5 w-3.5" strokeWidth={1.9} />;
}

export function ShowcaseSection({ onUseTemplate }: ShowcaseSectionProps) {
  const [filter, setFilter] = useState<GoalBucket | 'all'>('all');

  const items =
    filter === 'all'
      ? SHOWCASE_TEMPLATES
      : SHOWCASE_TEMPLATES.filter((t) => t.bucket === filter);

  return (
    <section id="gallery" className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Community gallery
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
            Boards people lock in daily.
          </h2>
          <p className="mt-3 text-base text-zinc-600">
            Every template includes aligned MacBook and phone layouts you can load and customize instantly — no sign-in needed.
          </p>
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                filter === item.id
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-900/10 bg-white/70 text-zinc-700 hover:bg-white'
              }`}
            >
              <FilterIcon id={item.id} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Spacious aligned 2-column grid with zero device overlap */}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {items.map((tpl) => {
          const previewBoard: BoardState = {
            title: tpl.boardTitle,
            showTitle: true,
            titleStyle: 'plate',
            theme: tpl.theme,
            goals: tpl.goals,
            hdUnlocked: true,
          };
          const theme = THEME_MAP[tpl.theme];
          return (
            <article
              key={tpl.id}
              className="glass-panel flex flex-col overflow-hidden rounded-3xl p-5 transition duration-200 hover:-translate-y-0.5"
            >
              {/* Clean side-by-side non-overlapping stage */}
              <div className="flex items-end justify-between gap-4 rounded-2xl border border-zinc-900/6 bg-zinc-900/[0.035] p-4 sm:p-5">
                <div className="w-[69%] min-w-0">
                  <BoardCanvas board={previewBoard} device="laptop" previewMode="lock" />
                </div>
                <div className="w-[24%] shrink-0">
                  <BoardCanvas board={previewBoard} device="mobile" previewMode="lock" />
                </div>
              </div>

              <div className="mt-5 flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                      style={{ background: theme.swatchGradient }}
                      aria-hidden="true"
                    />
                    <h3 className="truncate font-display text-lg font-bold tracking-tight text-zinc-900">
                      {tpl.title}
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-zinc-500 tabular-nums">
                    {tpl.downloadsLabel}
                  </span>
                </div>

                <p className="mt-1 text-xs font-medium text-zinc-500">
                  {theme.label} · {tpl.persona} · {tpl.goals.length} pins
                </p>

                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-zinc-600">
                  {tpl.summary}
                </p>

                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/12 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-900 hover:text-white"
                >
                  <span>Use this layout</span>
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
