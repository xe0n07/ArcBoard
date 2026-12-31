import {
  Award,
  Briefcase,
  Check,
  Compass,
  Dumbbell,
  FileText,
  Flame,
  GraduationCap,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Plane,
  Plus,
  Search,
  Square,
  Stamp,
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
import type {
  CardStyleId,
  GoalBucket,
  GoalItem,
  GoalTileKind,
  NoteTint,
  PinColor,
} from '../types';
import { createGoalItem, formatDaysLeftLabel, validateGoalInput } from '../utils/boardLogic';
import { searchPinPhoto } from '../utils/imageSearch';

interface GoalEditorPanelProps {
  goals: GoalItem[];
  selectedGoalId: string | null;
  onSelectGoal: (id: string | null) => void;
  onAddGoal: (goal: GoalItem) => void;
  onUpdateGoal: (id: string, patch: Partial<GoalItem>) => void;
  onDeleteGoal: (id: string) => void;
  onStampReached?: (reached: boolean) => void;
}

const MAX_GOALS = 30;

function BucketIcon({ bucket, className = 'h-3.5 w-3.5' }: { bucket: GoalBucket; className?: string }) {
  if (bucket === 'travel') return <Plane className={className} strokeWidth={1.8} />;
  if (bucket === 'fitness') return <Dumbbell className={className} strokeWidth={1.8} />;
  if (bucket === 'wealth') return <Landmark className={className} strokeWidth={1.8} />;
  if (bucket === 'student') return <GraduationCap className={className} strokeWidth={1.8} />;
  if (bucket === 'career') return <Briefcase className={className} strokeWidth={1.8} />;
  return <Flame className={className} strokeWidth={1.8} />;
}

function StyleIcon({ style, className = 'h-3.5 w-3.5' }: { style: CardStyleId; className?: string }) {
  if (style === 'polaroid') return <ImageIcon className={className} strokeWidth={1.8} />;
  if (style === 'poster') return <Square className={className} strokeWidth={1.8} />;
  if (style === 'boarding') return <Plane className={className} strokeWidth={1.8} />;
  if (style === 'bib') return <Ticket className={className} strokeWidth={1.8} />;
  if (style === 'plaque') return <Award className={className} strokeWidth={1.8} />;
  return <FileText className={className} strokeWidth={1.8} />;
}

const TILE_KIND_OPTIONS: Array<{ id: GoalTileKind; label: string }> = [
  { id: 'photo', label: 'Photo' },
  { id: 'quote', label: 'Quote' },
  { id: 'word', label: 'Word' },
];

export function GoalEditorPanel({
  goals,
  selectedGoalId,
  onSelectGoal,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onStampReached,
}: GoalEditorPanelProps) {
  const [filterBucket, setFilterBucket] = useState<GoalBucket | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2027-09-15');
  const [newBucket, setNewBucket] = useState<GoalBucket>('travel');
  const [newStyle, setNewStyle] = useState<CardStyleId>('polaroid');
  const [newTileKind, setNewTileKind] = useState<GoalTileKind>('photo');
  const [newMetric, setNewMetric] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [fetchingIds, setFetchingIds] = useState<Record<string, boolean>>({});
  const [fetchNotes, setFetchNotes] = useState<Record<string, string>>({});

  const visibleGoals =
    filterBucket === 'all' ? goals : goals.filter((g) => g.bucket === filterBucket);
  const reachedCount = goals.filter((g) => g.reached).length;
  const atLimit = goals.length >= MAX_GOALS;

  const runBrowserImageSearch = async (goalId: string, title: string) => {
    setFetchingIds((prev) => ({ ...prev, [goalId]: true }));
    setFetchNotes((prev) => ({ ...prev, [goalId]: '' }));
    try {
      const result = await searchPinPhoto(title);
      if (result) {
        onUpdateGoal(goalId, {
          imageUrl: result.objectUrl,
          isEphemeralImage: true,
          tileKind: 'photo',
        });
        setFetchNotes((prev) => ({
          ...prev,
          [goalId]: 'Photo loaded locally in your browser only',
        }));
      } else {
        setFetchNotes((prev) => ({
          ...prev,
          [goalId]: 'No matching web photo found. Upload your own anytime.',
        }));
      }
    } catch {
      setFetchNotes((prev) => ({
        ...prev,
        [goalId]: 'Could not reach image search. Try uploading instead.',
      }));
    } finally {
      setFetchingIds((prev) => {
        const next = { ...prev };
        delete next[goalId];
        return next;
      });
    }
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (atLimit) {
      setFormError(`Maximum ${MAX_GOALS} items per board.`);
      return;
    }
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
      tileKind: newTileKind,
      metric: newMetric || undefined,
      subtitle: newSubtitle || undefined,
      existingCount: goals.length,
    });
    onAddGoal(created);
    onSelectGoal(created.id);
    if (newTileKind === 'photo') {
      void runBrowserImageSearch(created.id, created.title);
    }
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
        onUpdateGoal(goalId, {
          imageUrl: reader.result,
          isEphemeralImage: false,
          tileKind: 'photo',
        });
        setFetchNotes((prev) => ({ ...prev, [goalId]: '' }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-950/12 pb-3 dark:border-zinc-800">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
            Goals &amp; tiles
          </h3>
          <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {goals.length}/{MAX_GOALS} items · {reachedCount} reached
          </p>
        </div>
        <button
          type="button"
          disabled={atLimit}
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-45 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add goal</span>
        </button>
      </div>

      {/* Category filters */}
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-zinc-950/10 pb-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setFilterBucket('all')}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[11px] font-medium transition ${
            filterBucket === 'all'
              ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
              : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
          }`}
        >
          <Compass className="h-3 w-3" strokeWidth={1.8} />
          <span>All</span>
        </button>
        {BUCKET_OPTIONS.map((bucket) => (
          <button
            key={bucket.id}
            type="button"
            onClick={() => setFilterBucket(bucket.id)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[11px] font-medium transition ${
              filterBucket === bucket.id
                ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
            }`}
          >
            <BucketIcon bucket={bucket.id} className="h-3 w-3" />
            <span>{bucket.label}</span>
          </button>
        ))}
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateGoal}
          className="space-y-3 border border-zinc-950/15 bg-white p-4 dark:border-zinc-700/80 dark:bg-[#1f1d1a]"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-goal-title"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Title or quote
              </label>
              <input
                id="new-goal-title"
                type="text"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. Trip to Kyoto"
                maxLength={64}
                className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-zinc-300"
              />
            </div>
            <div>
              <label
                htmlFor="new-goal-date"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Target Date
              </label>
              <input
                id="new-goal-date"
                type="date"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setFormError(null);
                }}
                className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 tabular-nums outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:focus:border-zinc-300"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-goal-bucket"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Category
              </label>
              <select
                id="new-goal-bucket"
                value={newBucket}
                onChange={(e) => setNewBucket(e.target.value as GoalBucket)}
                className="w-full border border-zinc-950/20 bg-white px-2.5 py-2 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
              >
                {BUCKET_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-goal-kind"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Tile Type
              </label>
              <select
                id="new-goal-kind"
                value={newTileKind}
                onChange={(e) => setNewTileKind(e.target.value as GoalTileKind)}
                className="w-full border border-zinc-950/20 bg-white px-2.5 py-2 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
              >
                {TILE_KIND_OPTIONS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-goal-style"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Pin Style
              </label>
              <select
                id="new-goal-style"
                value={newStyle}
                onChange={(e) => setNewStyle(e.target.value as CardStyleId)}
                className="w-full border border-zinc-950/20 bg-white px-2.5 py-2 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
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
              aria-label="Short note"
              maxLength={44}
              className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
            />
            <input
              type="text"
              value={newMetric}
              onChange={(e) => setNewMetric(e.target.value)}
              placeholder="Metric (e.g. $50k)"
              aria-label="Metric"
              maxLength={20}
              className="w-full border border-zinc-950/20 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
            />
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Photos stay strictly on your device. Auto-fetched web photos never hit our servers and reset on refresh.
          </p>

          {formError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
            >
              Add to board
            </button>
          </div>
        </form>
      )}

      {/* Quick-add inspiration row */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {QUICK_ADD_IDEAS.map((idea) => (
          <button
            key={idea.title}
            type="button"
            disabled={atLimit}
            onClick={() => {
              const created = createGoalItem({
                title: idea.title,
                date: idea.defaultDate || '2027-10-15',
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
              if (!idea.imageUrl) {
                void runBrowserImageSearch(created.id, created.title);
              }
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-800 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-40 dark:border-zinc-700 dark:bg-[#1f1d1a] dark:text-zinc-200 dark:hover:border-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
          >
            <Plus className="h-3 w-3 opacity-60" />
            <span>{idea.title}</span>
          </button>
        ))}
      </div>

      {/* Goal ledger list */}
      <div className="divide-y divide-zinc-950/10 border border-zinc-950/12 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#1a1816]">
        {visibleGoals.map((goal) => {
          const isSelected = selectedGoalId === goal.id;
          const isFetching = Boolean(fetchingIds[goal.id]);
          const note = fetchNotes[goal.id];
          return (
            <div
              key={goal.id}
              onClick={() => onSelectGoal(goal.id)}
              className={`p-3.5 transition ${isFetching ? 'cursor-app-loading' : ''} ${
                isSelected
                  ? 'bg-[#f8f8f6] dark:bg-[#24211e]'
                  : 'cursor-pointer bg-white hover:bg-[#fafaf8] dark:bg-[#1a1816] dark:hover:bg-[#201e1b]'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <label
                    className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-zinc-950/15 bg-zinc-100 dark:border-zinc-700 dark:bg-[#2a2723]"
                    title="Upload photo"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isFetching ? (
                      <Loader2 className="h-4 w-4 animate-spin text-zinc-700 dark:text-zinc-200" />
                    ) : goal.imageUrl ? (
                      <img src={goal.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Upload className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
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
                      maxLength={64}
                      aria-label={`Goal title for ${goal.title}`}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateGoal(goal.id, { title: e.target.value })}
                      className="w-full bg-transparent font-display text-sm font-bold text-zinc-950 outline-none focus:underline dark:text-[#f5f2ec]"
                    />
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <label
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center border border-zinc-950/12 bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-800 transition hover:border-zinc-950/35 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200"
                        title="Pick target date"
                      >
                        <input
                          type="date"
                          value={goal.date}
                          aria-label={`Target date for ${goal.title}`}
                          onChange={(e) => onUpdateGoal(goal.id, { date: e.target.value })}
                          className="bg-transparent font-mono text-[11px] tabular-nums outline-none"
                        />
                      </label>
                      <span className="font-mono text-[10px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                        {formatDaysLeftLabel(goal.date)}
                      </span>
                      {goal.isEphemeralImage && (
                        <span className="font-mono text-[10px] text-zinc-400">temp photo</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = !goal.reached;
                      onUpdateGoal(goal.id, { reached: next });
                      onStampReached?.(next);
                    }}
                    aria-label={goal.reached ? `Unmark ${goal.title} reached` : `Mark ${goal.title} reached`}
                    title={goal.reached ? 'Goal reached' : 'Stamp goal reached'}
                    className={`cursor-app-success inline-flex items-center gap-1 border px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider transition ${
                      goal.reached
                        ? 'border-emerald-700 bg-emerald-800 text-white dark:border-emerald-500 dark:bg-emerald-700'
                        : 'border-zinc-950/15 bg-white text-zinc-600 hover:border-emerald-700 hover:text-emerald-800 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-300 dark:hover:border-emerald-500 dark:hover:text-emerald-300'
                    }`}
                  >
                    {goal.reached ? <Check className="h-3 w-3" strokeWidth={2.8} /> : <Stamp className="h-3 w-3" />}
                    <span className="hidden sm:inline">{goal.reached ? 'Reached' : 'Stamp'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteGoal(goal.id);
                    }}
                    className="p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    aria-label={`Remove ${goal.title}`}
                    title="Remove pin"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isSelected && (
                <div
                  className="mt-3 space-y-3 border-t border-zinc-950/10 pt-3 dark:border-zinc-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Tile kind switcher for Gallery Frame, Mood Wall & Scrapbook */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Tile mode
                    </span>
                    <div className="inline-flex border border-zinc-950/15 dark:border-zinc-700">
                      {TILE_KIND_OPTIONS.map((opt, idx) => {
                        const active = (goal.tileKind || (goal.imageUrl ? 'photo' : 'quote')) === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateGoal(goal.id, { tileKind: opt.id })}
                            className={`px-2.5 py-1 text-[10px] font-semibold transition ${
                              idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                            } ${
                              active
                                ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                                : 'bg-white text-zinc-700 hover:bg-zinc-100 dark:bg-[#141311] dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pinboard card styles */}
                  <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
                    {CARD_STYLES.map((style) => {
                      const active = goal.style === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => onUpdateGoal(goal.id, { style: style.id })}
                          className={`flex flex-col items-center justify-center gap-1 border px-1.5 py-2 text-[10px] font-medium transition ${
                            active
                              ? 'border-zinc-950 bg-zinc-950 text-white dark:border-[#f5f2ec] dark:bg-[#f5f2ec] dark:text-[#141311]'
                              : 'border-zinc-950/12 bg-white text-zinc-700 hover:border-zinc-950/40 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-300 dark:hover:border-zinc-400'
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
                      aria-label={`Short note for ${goal.title}`}
                      onChange={(e) => onUpdateGoal(goal.id, { subtitle: e.target.value })}
                      className="border border-zinc-950/15 bg-white px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
                    />
                    <input
                      type="text"
                      value={goal.metric || ''}
                      maxLength={20}
                      placeholder="Metric (e.g. $50k)"
                      aria-label={`Metric for ${goal.title}`}
                      onChange={(e) => onUpdateGoal(goal.id, { metric: e.target.value })}
                      className="border border-zinc-950/15 bg-white px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isFetching}
                      onClick={() => void runBrowserImageSearch(goal.id, goal.title)}
                      className="inline-flex items-center gap-1.5 border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-950 hover:text-white disabled:opacity-50 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                    >
                      {isFetching ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Search className="h-3 w-3" />
                      )}
                      <span>{isFetching ? 'Searching...' : 'Auto photo'}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
                                active
                                  ? 'ring-2 ring-zinc-950 ring-offset-2 dark:ring-[#f5f2ec] dark:ring-offset-[#24211e]'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ background: sw.gradient }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {goal.style === 'note' && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
                              className={`h-4 w-4 border border-zinc-950/20 transition ${
                                active ? 'ring-2 ring-zinc-950 ring-offset-1 dark:ring-[#f5f2ec]' : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: sw.bg }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {note && (
                    <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">{note}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
