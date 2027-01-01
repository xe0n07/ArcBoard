import {
  Briefcase,
  Check,
  ChevronRight,
  Compass,
  Dumbbell,
  Flame,
  GraduationCap,
  Landmark,
  Loader2,
  Plane,
  Plus,
  Scissors,
  Search,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import {
  createGoalItem,
  formatBadgeDate,
  formatDayMonthUpper,
  formatDaysLeftLabel,
  formatShortMonthYear,
  generateAirportCode,
  validateGoalInput,
} from '../utils/boardLogic';
import { generateCutoutStickerDataUrl, getCachedCutoutDataUrl } from '../utils/cutout';
import { searchPinPhoto } from '../utils/imageSearch';
import { DatePicker } from './DatePicker';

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

const TILE_KIND_OPTIONS: Array<{ id: GoalTileKind; label: string }> = [
  { id: 'photo', label: 'Photo' },
  { id: 'quote', label: 'Quote' },
  { id: 'word', label: 'Word' },
];

/**
 * Live mini-preview matching the user's attached reference picker so users
 * can see how each card style (Cut-out, Polaroid, Poster, Pass, Race, Plaque, Note)
 * actually looks with their own goal title and image before picking it.
 */
function CardStyleThumbnail({
  styleId,
  goal,
  cutoutPreviewUrl,
}: {
  styleId: CardStyleId;
  goal: GoalItem;
  cutoutPreviewUrl?: string;
}) {
  const shortTitle = (goal.title || 'Goal').slice(0, 10);
  const { day, month } = formatDayMonthUpper(goal.date);
  const code = generateAirportCode(goal.title || 'Goal');
  const noteTint = NOTE_TINTS[goal.noteTint] || NOTE_TINTS.cream;
  const img = goal.imageUrl;

  if (styleId === 'cutout') {
    return (
      <div className="relative flex h-[54px] w-[62px] items-center justify-center">
        {cutoutPreviewUrl ? (
          <img
            src={cutoutPreviewUrl}
            alt=""
            className="max-h-[46px] max-w-[54px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
          />
        ) : img ? (
          <div className="h-[44px] w-[42px] overflow-hidden rounded-[10px] border-[3px] border-white bg-white shadow-sm">
            <img src={img} alt="" className="h-full w-full rounded-[7px] object-cover" />
          </div>
        ) : (
          <div className="flex h-[38px] w-[48px] items-center justify-center rounded-[10px] border-[3px] border-white bg-[#f1ede4] text-[8px] font-bold text-zinc-900 shadow-sm">
            {shortTitle.slice(0, 5)}
          </div>
        )}
        <span className="absolute bottom-0.5 rounded-[3px] border border-white bg-zinc-950 px-1 py-[1px] font-display text-[6px] font-extrabold uppercase leading-none text-white">
          {shortTitle.slice(0, 8)}
        </span>
      </div>
    );
  }

  if (styleId === 'polaroid') {
    return (
      <div className="flex h-[54px] w-[42px] flex-col rounded-[2px] bg-[#fbfaf6] p-[3px] pb-[4px] text-zinc-900 shadow-sm">
        <div className="h-[34px] w-full overflow-hidden bg-zinc-200">
          {img && <img src={img} alt="" className="h-full w-full object-cover" />}
        </div>
        <span
          className="mt-[2px] truncate text-center text-[7px] font-bold leading-none"
          style={{ fontFamily: 'var(--font-hand)' }}
        >
          {shortTitle}
        </span>
      </div>
    );
  }

  if (styleId === 'poster') {
    return (
      <div className="relative h-[54px] w-[44px] overflow-hidden rounded-[2px] bg-zinc-900 shadow-sm">
        {img && <img src={img} alt="" className="h-full w-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-[3px] text-left">
          <div className="truncate font-display text-[6px] font-bold leading-none text-white">
            {shortTitle}
          </div>
          <div className="mt-[1px] font-mono text-[4.5px] uppercase text-zinc-300">
            {formatShortMonthYear(goal.date)}
          </div>
        </div>
      </div>
    );
  }

  if (styleId === 'boarding') {
    return (
      <div className="w-[64px] overflow-hidden rounded-[3px] bg-[#fbfaf6] text-zinc-900 shadow-sm">
        <div className="flex items-center justify-between bg-zinc-900 px-1 py-[2px] font-mono text-[4.5px] font-bold text-zinc-100">
          <span>PASS</span>
          <span className="text-amber-300">{code}</span>
        </div>
        <div className="flex items-center gap-1 p-1">
          {img && <img src={img} alt="" className="h-5 w-5 shrink-0 rounded-[1.5px] object-cover" />}
          <div className="min-w-0 text-left">
            <div className="truncate font-display text-[5.5px] font-extrabold uppercase leading-tight">
              {shortTitle}
            </div>
            <div className="truncate font-mono text-[4px] text-zinc-500">
              {formatBadgeDate(goal.date).slice(0, 6)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (styleId === 'bib') {
    return (
      <div className="w-[50px] overflow-hidden rounded-[3px] bg-[#fbfaf6] text-zinc-900 shadow-sm">
        <div className="relative h-[16px] overflow-hidden bg-zinc-900">
          {img && <img src={img} alt="" className="h-full w-full object-cover opacity-70" />}
          <div className="absolute inset-x-0 bottom-[2px] truncate px-1 text-center font-display text-[5px] font-extrabold uppercase text-white">
            {shortTitle}
          </div>
        </div>
        <div className="py-1 text-center font-display text-[9px] font-extrabold leading-none tabular-nums">
          {day} {month}
        </div>
      </div>
    );
  }

  if (styleId === 'plaque') {
    return (
      <div className="w-[60px] rounded-[3px] bg-[#f2efe6] p-[3px] text-zinc-900 shadow-sm">
        <div className="rounded-[2px] border border-zinc-900/20 px-1.5 py-1 text-left">
          <div className="truncate font-mono text-[4.5px] font-semibold uppercase text-zinc-500">
            {shortTitle}
          </div>
          <div className="mt-0.5 truncate font-display text-[9px] font-extrabold leading-none tabular-nums">
            {goal.metric || formatShortMonthYear(goal.date)}
          </div>
        </div>
      </div>
    );
  }

  // Note card
  return (
    <div
      className="flex h-[50px] w-[46px] flex-col items-center justify-center rounded-[2px] px-1 text-center shadow-sm"
      style={{ backgroundColor: noteTint.bg, color: noteTint.ink }}
    >
      <span
        className="line-clamp-2 text-[9px] font-bold leading-none"
        style={{ fontFamily: 'var(--font-hand)' }}
      >
        {shortTitle}
      </span>
      <span className="mt-1 h-px w-5" style={{ backgroundColor: noteTint.rule }} />
    </div>
  );
}

function SelectedCardInspector({
  goal,
  isFetching,
  note,
  onUpdate,
  onRunAutoPhoto,
  onUploadFile,
}: {
  goal: GoalItem;
  isFetching: boolean;
  note?: string;
  onUpdate: (patch: Partial<GoalItem>) => void;
  onRunAutoPhoto: () => void;
  onUploadFile: (file: File | null) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [cutoutPreview, setCutoutPreview] = useState<string | undefined>(() =>
    goal.imageUrl ? getCachedCutoutDataUrl(goal.imageUrl) : undefined
  );
  const [cuttingOut, setCuttingOut] = useState(false);

  useEffect(() => {
    let active = true;
    if (!goal.imageUrl) {
      setCutoutPreview(undefined);
      return;
    }
    const cached = getCachedCutoutDataUrl(goal.imageUrl);
    if (cached) {
      setCutoutPreview(cached);
      return;
    }
    void generateCutoutStickerDataUrl(goal.imageUrl).then((url) => {
      if (active && url) setCutoutPreview(url);
    });
    return () => {
      active = false;
    };
  }, [goal.imageUrl]);

  const handleCutoutToggle = async (mode: 'cutout' | 'full') => {
    onUpdate({
      cutoutMode: mode,
      ...(mode === 'cutout' && goal.style !== 'cutout' && goal.style !== 'polaroid' && goal.style !== 'poster' && goal.style !== 'boarding' && goal.style !== 'bib'
        ? { style: 'cutout' }
        : {}),
    });
    if (mode === 'cutout' && goal.imageUrl && !getCachedCutoutDataUrl(goal.imageUrl)) {
      setCuttingOut(true);
      const url = await generateCutoutStickerDataUrl(goal.imageUrl);
      if (url) setCutoutPreview(url);
      setCuttingOut(false);
    }
  };

  const scrollStylesRight = () => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: 160, behavior: 'smooth' });
  };

  const cutoutActive = goal.style === 'cutout' || goal.cutoutMode === 'cutout';

  return (
    <div
      className="mt-3 space-y-3 border-t border-zinc-950/10 pt-3 dark:border-zinc-800"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Tile kind switcher for Gallery Frame, Mood Wall & Scrapbook */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
          Card look
        </span>
        <div className="inline-flex border border-zinc-950/15 dark:border-zinc-700">
          {TILE_KIND_OPTIONS.map((opt, idx) => {
            const active = (goal.tileKind || (goal.imageUrl ? 'photo' : 'quote')) === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdate({ tileKind: opt.id })}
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

      {/* Horizontal visual card-style thumbnail picker (Cut-out, Polaroid, Poster, Pass, Race bib, Plaque, Note) */}
      <div className="relative">
        <div
          ref={scrollerRef}
          className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-1 pr-9"
          role="listbox"
          aria-label="Card styles"
        >
          {CARD_STYLES.map((style) => {
            const active = goal.style === style.id;
            return (
              <button
                key={style.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onUpdate({
                    style: style.id,
                    ...(style.id === 'cutout' ? { cutoutMode: 'cutout' } : {}),
                  });
                }}
                className={`flex w-[78px] shrink-0 flex-col items-center justify-between gap-1.5 rounded-[10px] border px-1.5 py-2 transition ${
                  active
                    ? 'border-zinc-950 bg-zinc-950/5 shadow-sm ring-1 ring-zinc-950 dark:border-[#f5f2ec] dark:bg-white/10 dark:ring-[#f5f2ec]'
                    : 'border-zinc-950/10 bg-[#f6f5f2] hover:border-zinc-950/35 dark:border-zinc-700/80 dark:bg-[#141311] dark:hover:border-zinc-400'
                }`}
              >
                <CardStyleThumbnail
                  styleId={style.id}
                  goal={goal}
                  cutoutPreviewUrl={cutoutPreview}
                />
                <span
                  className={`truncate text-[10px] font-semibold leading-none ${
                    active ? 'text-zinc-950 dark:text-[#f5f2ec]' : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {style.label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={scrollStylesRight}
          aria-label="Scroll more card styles"
          className="absolute right-0 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-950/15 bg-white text-zinc-800 shadow-md transition hover:scale-105 hover:border-zinc-950 dark:border-zinc-600 dark:bg-[#24211e] dark:text-[#f5f2ec]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Cut out / Full photo toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-zinc-950/15 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-[#141311]">
          <button
            type="button"
            disabled={!goal.imageUrl}
            onClick={() => void handleCutoutToggle('cutout')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition disabled:opacity-45 ${
              cutoutActive
                ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#f5f2ec] dark:text-[#141311]'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            {cuttingOut ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Scissors className="h-3 w-3" />
            )}
            <span>Cut out</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCutoutToggle('full')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              !cutoutActive
                ? 'bg-white text-zinc-950 shadow-sm dark:bg-[#f5f2ec] dark:text-[#141311]'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Full photo
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="inline-flex cursor-pointer items-center gap-1.5 border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
            title="Upload your own photo (drag & drop or browse)"
          >
            <Upload className="h-3 w-3" />
            <span>Upload</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.currentTarget.value = '';
                onUploadFile(file);
              }}
            />
          </label>
          <button
            type="button"
            disabled={isFetching}
            onClick={onRunAutoPhoto}
            className="inline-flex items-center gap-1.5 border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-950 hover:text-white disabled:opacity-50 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
          >
            {isFetching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Search className="h-3 w-3" />
            )}
            <span>{isFetching ? 'Searching...' : 'Auto photo'}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={goal.subtitle || ''}
          maxLength={44}
          placeholder="Short note"
          aria-label={`Short note for ${goal.title}`}
          onChange={(e) => onUpdate({ subtitle: e.target.value })}
          className="min-w-0 border border-zinc-950/15 bg-white px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
        />
        <input
          type="text"
          value={goal.metric || ''}
          maxLength={20}
          placeholder="Metric (e.g. $50k)"
          aria-label={`Metric for ${goal.title}`}
          onChange={(e) => onUpdate({ metric: e.target.value })}
          className="min-w-0 border border-zinc-950/15 bg-white px-3 py-1.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-400">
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
                  onClick={() => onUpdate({ pinColor: color })}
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
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Paper
            </span>
            {(Object.keys(NOTE_TINTS) as NoteTint[]).map((tint) => {
              const sw = NOTE_TINTS[tint];
              const active = goal.noteTint === tint;
              return (
                <button
                  key={tint}
                  type="button"
                  onClick={() => onUpdate({ noteTint: tint })}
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
  );
}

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
  const [dragOverGoalId, setDragOverGoalId] = useState<string | null>(null);
  const seenPhotosRef = useRef<
    Record<string, { urls: string[]; titles: string[]; attempt: number }>
  >({});

  const visibleGoals =
    filterBucket === 'all' ? goals : goals.filter((g) => g.bucket === filterBucket);
  const reachedCount = goals.filter((g) => g.reached).length;
  const atLimit = goals.length >= MAX_GOALS;

  const runBrowserImageSearch = async (
    goalId: string,
    title: string,
    style?: CardStyleId,
    currentImageUrl?: string
  ) => {
    setFetchingIds((prev) => ({ ...prev, [goalId]: true }));
    setFetchNotes((prev) => ({ ...prev, [goalId]: '' }));
    const history = seenPhotosRef.current[goalId] || { urls: [], titles: [], attempt: 0 };
    if (currentImageUrl && !history.urls.includes(currentImageUrl)) {
      history.urls.push(currentImageUrl);
    }
    const nextAttempt = history.attempt;
    seenPhotosRef.current[goalId] = { ...history, attempt: nextAttempt + 1 };

    try {
      const result = await searchPinPhoto(title, {
        style,
        excludeUrls: history.urls,
        excludeTitles: history.titles,
        attempt: nextAttempt,
      });
      if (result) {
        seenPhotosRef.current[goalId] = {
          urls: [...history.urls, result.objectUrl].slice(-24),
          titles: [...history.titles, result.sourceTitle].slice(-24),
          attempt: nextAttempt + 1,
        };
        onUpdateGoal(goalId, {
          imageUrl: result.objectUrl,
          isEphemeralImage: true,
          tileKind: 'photo',
        });
        setFetchNotes((prev) => ({
          ...prev,
          [goalId]: `New photo loaded · ${result.sourceTitle.slice(0, 32)}`,
        }));
      } else {
        setFetchNotes((prev) => ({
          ...prev,
          [goalId]: 'No more matching photos found. Upload your own anytime.',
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
      void runBrowserImageSearch(created.id, created.title, created.style);
    }
    setNewTitle('');
    setNewMetric('');
    setNewSubtitle('');
    setFormError(null);
    setShowAddForm(false);
  };

  const readAndOptimizeImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1400;
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
          const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Canvas unavailable');
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const preserveAlpha = file.type === 'image/png' || file.type === 'image/webp';
          const dataUrl = preserveAlpha
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.86);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        // Fallback to raw FileReader for edge image formats
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read image'));
        };
        reader.onerror = () => reject(new Error('Could not read image'));
        reader.readAsDataURL(file);
      };
      img.src = objectUrl;
    });

  const handlePhotoUpload = async (goalId: string, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFetchNotes((prev) => ({
        ...prev,
        [goalId]: 'Please choose an image file (JPG, PNG, WebP, or GIF).',
      }));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFetchNotes((prev) => ({
        ...prev,
        [goalId]: 'Image is larger than 15 MB. Try a smaller photo.',
      }));
      return;
    }
    try {
      const optimizedDataUrl = await readAndOptimizeImage(file);
      onUpdateGoal(goalId, {
        imageUrl: optimizedDataUrl,
        isEphemeralImage: false,
        tileKind: 'photo',
      });
      setFetchNotes((prev) => ({
        ...prev,
        [goalId]: `Uploaded · ${file.name.slice(0, 28)}`,
      }));
    } catch {
      setFetchNotes((prev) => ({
        ...prev,
        [goalId]: 'Could not process that image. Try a JPG or PNG.',
      }));
    }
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
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400"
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
              <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Target Date
              </span>
              <DatePicker
                value={newDate}
                ariaLabel="Target date for new goal"
                onChange={(nextIso) => {
                  setNewDate(nextIso);
                  setFormError(null);
                }}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-goal-bucket"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-400"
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
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400"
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
            <div className="col-span-2 sm:col-span-1">
              <label
                htmlFor="new-goal-style"
                className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400"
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
                void runBrowserImageSearch(created.id, created.title, created.style);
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
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <label
                    className={`relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden border transition ${
                      dragOverGoalId === goal.id
                        ? 'scale-105 border-amber-500 bg-amber-50 ring-2 ring-amber-400 dark:bg-amber-950/40'
                        : 'border-zinc-950/15 bg-zinc-100 hover:border-zinc-950/50 dark:border-zinc-700 dark:bg-[#2a2723] dark:hover:border-zinc-400'
                    }`}
                    title="Upload photo (click or drag & drop)"
                    onClick={(e) => e.stopPropagation()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragOverGoalId !== goal.id) setDragOverGoalId(goal.id);
                    }}
                    onDragLeave={(e) => {
                      e.stopPropagation();
                      if (dragOverGoalId === goal.id) setDragOverGoalId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverGoalId(null);
                      const droppedFile = e.dataTransfer.files?.[0] || null;
                      if (droppedFile) void handlePhotoUpload(goal.id, droppedFile);
                    }}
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
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        e.currentTarget.value = '';
                        void handlePhotoUpload(goal.id, file);
                      }}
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
                      className="w-full min-w-0 bg-transparent font-display text-sm font-bold text-zinc-950 outline-none focus:underline dark:text-[#f5f2ec]"
                    />
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <DatePicker
                        value={goal.date}
                        compact
                        ariaLabel={`Target date for ${goal.title}`}
                        onChange={(nextIso) => onUpdateGoal(goal.id, { date: nextIso })}
                      />
                      <span className="font-mono text-[10px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatDaysLeftLabel(goal.date)}
                      </span>
                      {goal.isEphemeralImage && (
                        <span className="font-mono text-[10px] text-sky-600 dark:text-sky-400">temp photo</span>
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
                <SelectedCardInspector
                  goal={goal}
                  isFetching={isFetching}
                  note={note}
                  onUpdate={(patch) => onUpdateGoal(goal.id, patch)}
                  onRunAutoPhoto={() =>
                    void runBrowserImageSearch(goal.id, goal.title, goal.style, goal.imageUrl)
                  }
                  onUploadFile={(file) => void handlePhotoUpload(goal.id, file)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
