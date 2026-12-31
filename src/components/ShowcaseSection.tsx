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
  if (id === 'travel') return <Plane className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'fitness') return <Dumbbell className="h-3.5 w-3.5" strokeWidth={1.8} />;
  if (id === 'wealth') return <Landmark className="h-3.5 w-3.5" strokeWidth={1.8} />;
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
    <section id="gallery" className="w-full border-t border-zinc-950/12 bg-white">
      <div className="grid w-full border-b border-zinc-950/10 lg:grid-cols-12">
        <div className="flex items-start border-b border-zinc-950/10 px-5 py-10 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-12 xl:px-16">
          <span className="font-mono text-xs font-semibold tracking-[0.14em] text-zinc-500 tabular-nums">
            03 / INDEX
          </span>
        </div>

        <div className="flex flex-col justify-between gap-6 px-5 py-10 sm:px-8 lg:col-span-9 lg:px-12 lg:py-12 xl:flex-row xl:items-end xl:px-16">
          <div className="max-w-lg">
            <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 sm:text-[2.65rem]">
              Ready layouts from the archive.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base">
              Tap any plate to open it in the studio for your laptop, phone, and printable poster.
            </p>
          </div>

          <div className="no-scrollbar inline-flex shrink-0 items-center self-start border border-zinc-950/15 overflow-x-auto xl:self-auto">
            {FILTERS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-2 text-xs font-semibold transition ${
                  idx !== 0 ? 'border-l border-zinc-950/12' : ''
                } ${
                  filter === item.id
                    ? 'bg-zinc-950 text-white'
                    : 'bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
                }`}
              >
                <FilterIcon id={item.id} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid w-full border-b border-zinc-950/12 md:grid-cols-2 xl:grid-cols-3">
        {items.map((tpl, idx) => {
          const previewBoard: BoardState = {
            title: tpl.boardTitle,
            showTitle: true,
            titleStyle: 'plate',
            theme: tpl.theme,
            goals: tpl.goals,
          };
          const theme = THEME_MAP[tpl.theme];
          return (
            <article
              key={tpl.id}
              className="group flex flex-col border-b border-r border-zinc-950/10 bg-[#fafaf8] transition hover:bg-white"
            >
              <div className="flex items-end justify-between gap-4 border-b border-zinc-950/10 bg-[#f0f0ec] p-6 sm:p-8">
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
                    <span className="font-mono text-[10px] font-semibold text-zinc-400 tabular-nums">
                      0{idx + 1}
                    </span>
                    <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-zinc-950">
                      {tpl.title}
                    </h3>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-zinc-500 tabular-nums">
                    {tpl.downloadsLabel}
                  </span>
                </div>

                <p className="mt-1.5 flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 border border-black/20"
                    style={{ background: theme.swatchGradient }}
                    aria-hidden="true"
                  />
                  <span>{theme.label}</span>
                  <span>·</span>
                  <span>{tpl.goals.length} pins</span>
                </p>

                <p className="mt-3 flex-1 text-sm leading-relaxed text-zinc-600">
                  {tpl.summary}
                </p>

                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="mt-6 inline-flex w-full items-center justify-between border border-zinc-950/20 bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 transition group-hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  <span>Load plate in studio</span>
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
