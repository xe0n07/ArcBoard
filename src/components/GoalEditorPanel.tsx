import {
  Award,
  CheckCircle2,
  Circle,
  Compass,
  Dumbbell,
  FileText,
  Flame,
  Image as ImageIcon,
  Landmark,
  Plane,
  Plus,
  Square,
  Ticket,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import {
  BUCKET_OPTIONS,
  CARD_STYLES,
  NOTE_TINTS,
  PIN_COLORS,
  QUICK_ADD_IDEAS,
} from '../data/presets';
import type { CardStyleId, GoalBucket, GoalItem, NoteTint, PinColor } from '../types';
import { createGoalItem, formatDaysLeftLabel, validateGoalInput } from '../utils/boardLogic';

interface GoalEditorPanelProps {
  goals: GoalItem[];
  selectedGoalId: string | null;
  onSelectGoal: (id: string | null) => void;
  onAddGoal: (goal: GoalItem) => void;
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onDeleteGoal: (id: string) => void;
}

function BucketIcon({ bucket, className = 'h-3.5 w-3.5' }: { bucket: GoalBucket; className?: string }) {
  if (bucket === 'travel') return <Plane className={className} strokeWidth={1.9} />;
  if (bucket === 'fitness') return <Dumbbell className={className} strokeWidth={1.9} />;
  if (bucket === 'wealth') return <Landmark className={className} strokeWidth={1.9} />;
  return <Flame className={className} strokeWidth={1.9} />;
}

function StyleIcon({ style, className = 'h-3.5 w-3.5' }: { style: CardStyleId; className?: string }) {
  if (style === 'polaroid') return <ImageIcon className={className} strokeWidth={1.9} />;
  if (style === 'poster') return <Square className={className} strokeWidth={1.9} />;
  if (style === 'boarding') return <Plane className={className} strokeWidth={1.9} />;
  if (style === 'bib') return <Ticket className={className} strokeWidth={1.9} />;
  if (style === 'plaque') return <Award className={className} strokeWidth={1.9} />;
  return <FileText className={className} strokeWidth={1.9} />;
}

export function GoalEditorPanel({
  goals,
  selectedGoalId,
  onSelectGoal,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
}: GoalEditorPanelProps) {
  const [filterBucket, setFilterBucket] = useState<GoalBucket | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2027-09-15');
  const [newBucket, setNewBucket] = useState<GoalBucket>('discipline');
  const [newStyle, setNewStyle] = useState<CardStyleId>('polaroid');
  const [newMetric, setNewMetric] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const visibleGoals =
    filterBucket === 'all' ? goals : goals.filter((g) => g.bucket === filterBucket);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateGoalInput({ title: newTitle, date: newDate });
    if (!check.valid) {
      setFormError(check.error || 'Please check your goal details.');
      return;
    }
    const created = createGoalItem({
      title: newTitle,
      date: newDate,
      bucket: newBucket,
      style: newStyle,
      metric: newMetric || undefined,
      subtitle: newSubtitle || undefined,
      existingCount: goals.length,
    });
    onAddGoal(created);
    onSelectGoal(created.id);
    setNewTitle('');
    setNewMetric('');
    setNewSubtitle('');
    setFormError(null);
    setShowAddForm(false);
  };

  const handlePhotoUpload = (goalId: string, file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateGoal(goalId, { imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight text-zinc-900">
            Pinned goals
          </h3>
          <p className="text-xs text-zinc-500 tabular-nums">
            {goals.length} on board · select any pin to customize
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Pin goal</span>
        </button>
      </div>

      {/* Category filters */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterBucket('all')}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition ${
            filterBucket === 'all'
              ? 'border-zinc-900 bg-zinc-900 text-white'
              : 'border-zinc-900/10 bg-white/70 text-zinc-700 hover:bg-white'
          }`}
        >
          <Compass className="h-3 w-3" strokeWidth={1.9} />
          <span>All</span>
        </button>
        {BUCKET_OPTIONS.map((bucket) => (
          <button
            key={bucket.id}
            type="button"
            onClick={() => setFilterBucket(bucket.id)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition ${
              filterBucket === bucket.id
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-900/10 bg-white/70 text-zinc-700 hover:bg-white'
            }`}
          >
            <BucketIcon bucket={bucket.id} className="h-3 w-3" />
            <span>{bucket.label}</span>
          </button>
        ))}
      </div>

      {showAddForm && (
        <form onSubmit={handleCreateGoal} className="glass-panel space-y-3 rounded-2xl p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Title
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. Lisbon Trip"
                maxLength={44}
                className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Target Date
              </label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setFormError(null);
                }}
                className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Category
              </label>
              <select
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as GoalBucket)}
                className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              >
                {BUCKET_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Pin Format
              </label>
              <select
                value={newStyle}
                onChange={(e) => setNewStyle(e.target.value as CardStyleId)}
                className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              >
                {CARD_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Short note (optional)"
              maxLength={44}
              className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              value={newMetric}
              onChange={(e) => setNewMetric(e.target.value)}
              placeholder="Metric (e.g. $50k)"
              maxLength={20}
              className="w-full rounded-xl border border-zinc-900/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
          </div>

          {formError && <p className="text-xs font-medium text-rose-600">{formError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Add to board
            </button>
          </div>
        </form>
      )}

      {/* Quick-add inspiration row */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {QUICK_ADD_IDEAS.map((idea) => (
          <button
            key={idea.title}
            type="button"
            onClick={() => {
              const created = createGoalItem({
                title: idea.title,
                date: '2027-10-15',
                bucket: idea.bucket,
                style: idea.style,
                pinColor: idea.pinColor,
                noteTint: idea.noteTint,
                metric: idea.metric,
                subtitle: idea.subtitle,
                imageUrl: idea.imageUrl,
                existingCount: goals.length,
              });
              onAddGoal(created);
              onSelectGoal(created.id);
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-zinc-900/8 bg-white/60 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-white"
          >
            <Plus className="h-3 w-3 text-zinc-500" />
            <span>{idea.title}</span>
          </button>
        ))}
      </div>

      {/* Goal cards list */}
      <div className="space-y-2.5">
        {visibleGoals.map((goal) => {
          const isSelected = selectedGoalId === goal.id;
          return (
            <div
              key={goal.id}
              onClick={() => onSelectGoal(goal.id)}
              className={`rounded-2xl border p-3.5 transition ${
                isSelected
                  ? 'border-zinc-900/25 bg-white/95 shadow-sm'
                  : 'cursor-pointer border-zinc-900/8 bg-white/60 hover:bg-white/85'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <label
                    className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-zinc-900/10 bg-zinc-100"
                    title="Upload photo"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {goal.imageUrl ? (
                      <img src={goal.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Upload className="h-4 w-4 text-zinc-500" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoUpload(goal.id, e.target.files?.[0] || null)}
                    />
                  </label>
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={goal.title}
                      maxLength={44}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateGoal(goal.id, { title: e.target.value })}
                      className="w-full bg-transparent font-display text-sm font-bold text-zinc-900 outline-none focus:underline"
                    />
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                      <input
                        type="date"
                        value={goal.date}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateGoal(goal.id, { date: e.target.value })}
                        className="bg-transparent font-mono text-[11px] tabular-nums outline-none"
                      />
                      <span className="text-zinc-300">·</span>
                      <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                        {formatDaysLeftLabel(goal.date)}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteGoal(goal.id);
                  }}
                  className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600"
                  title="Remove pin"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {isSelected && (
                <div
                  className="mt-3 space-y-3 border-t border-zinc-900/8 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {CARD_STYLES.map((style) => {
                      const active = goal.style === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => onUpdateGoal(goal.id, { style: style.id })}
                          className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-medium transition ${
                            active
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-900/10 bg-white text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          <StyleIcon style={style.id} className="h-3.5 w-3.5" />
                          <span className="truncate">{style.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={goal.subtitle || ''}
                      maxLength={44}
                      placeholder="Short note"
                      onChange={(e) => onUpdateGoal(goal.id, { subtitle: e.target.value })}
                      className="rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      value={goal.metric || ''}
                      maxLength={20}
                      placeholder="Metric (e.g. $50k)"
                      onChange={(e) => onUpdateGoal(goal.id, { metric: e.target.value })}
                      className="rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                    />
                  </div>

                  {/* Pushpin color + Note tint + Achieved */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Pin
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(Object.keys(PIN_COLORS) as PinColor[]).map((color) => {
                          const sw = PIN_COLORS[color];
                          const active = goal.pinColor === color;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => onUpdateGoal(goal.id, { pinColor: color })}
                              aria-label={`Pin color ${sw.label}`}
                              className={`h-4 w-4 rounded-full transition ${
                                active ? 'ring-2 ring-zinc-900 ring-offset-2' : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ background: sw.gradient }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {goal.style === 'note' && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Paper
                        </span>
                        {(Object.keys(NOTE_TINTS) as NoteTint[]).map((tint) => {
                          const sw = NOTE_TINTS[tint];
                          const active = goal.noteTint === tint;
                          return (
                            <button
                              key={tint}
                              type="button"
                              onClick={() => onUpdateGoal(goal.id, { noteTint: tint })}
                              aria-label={`Paper ${sw.label}`}
                              className={`h-4 w-4 rounded-sm border border-zinc-900/20 transition ${
                                active ? 'ring-2 ring-zinc-900 ring-offset-1' : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: sw.bg }}
                            />
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onUpdateGoal(goal.id, { reached: !goal.reached })}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1 text-[11px] font-semibold transition ${
                        goal.reached
                          ? 'bg-emerald-700 text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      {goal.reached ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Circle className="h-3.5 w-3.5" />
                      )}
                      <span>{goal.reached ? 'Achieved' : 'Mark done'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
