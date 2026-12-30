import {
  ArrowDown,
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  Laptop,
  LayoutGrid,
  Lock,
  Share2,
  Shuffle,
  Smartphone,
  Sparkles,
  Target,
  Type,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { CheckoutModal } from './components/CheckoutModal';
import { GoalEditorPanel } from './components/GoalEditorPanel';
import { ShareModal } from './components/ShareModal';
import { ShowcaseSection } from './components/ShowcaseSection';
import { DEFAULT_GOALS, THEMES, THEME_MAP } from './data/presets';
import type {
  BoardState,
  BoardThemeId,
  BoardTitleStyle,
  DeviceTarget,
  GoalItem,
  ItemPlacement,
  PreviewMode,
  ShowcaseTemplate,
  StudioViewMode,
} from './types';
import { applyAutoLayout, sanitizeBoardTitle } from './utils/boardLogic';
import { downloadWallpaper } from './utils/canvasExporter';

const STORAGE_KEY = 'fixate_board_v1';

const DEFAULT_BOARD: BoardState = {
  title: 'LOCK IN',
  showTitle: true,
  titleStyle: 'plate',
  theme: 'walnut',
  goals: DEFAULT_GOALS,
  hdUnlocked: false,
};

function loadLocalBoard(): BoardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BOARD;
    const parsed = JSON.parse(raw) as Partial<BoardState>;
    const theme = parsed.theme && THEME_MAP[parsed.theme] ? parsed.theme : 'walnut';
    const titleStyle: BoardTitleStyle =
      parsed.titleStyle === 'clean' || parsed.titleStyle === 'bold' || parsed.titleStyle === 'plate'
        ? parsed.titleStyle
        : 'plate';
    return {
      title: typeof parsed.title === 'string' ? sanitizeBoardTitle(parsed.title) : 'LOCK IN',
      showTitle: typeof parsed.showTitle === 'boolean' ? parsed.showTitle : true,
      titleStyle,
      theme,
      goals: Array.isArray(parsed.goals) && parsed.goals.length > 0 ? parsed.goals : DEFAULT_GOALS,
      hdUnlocked: Boolean(parsed.hdUnlocked),
      unlockedAt: parsed.unlockedAt,
    };
  } catch {
    return DEFAULT_BOARD;
  }
}

export default function App() {
  const [board, setBoard] = useState<BoardState>(loadLocalBoard);
  const [studioView, setStudioView] = useState<StudioViewMode>('dual');
  const [activeDevice, setActiveDevice] = useState<DeviceTarget>('laptop');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('lock');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(DEFAULT_GOALS[0]?.id || null);
  const [layoutSeed, setLayoutSeed] = useState(0);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [busyExport, setBusyExport] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  // Persist privately on device (no sign-in, no auth)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
    } catch {
      // Ignore quota errors with large uploaded images
    }
  }, [board]);

  // Verify return from Dodo Payments checkout
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    const paymentId = params.get('payment_id');
    if (paymentStatus === 'success' && paymentId) {
      fetch(`/api/checkout/verify?payment_id=${encodeURIComponent(paymentId)}`)
        .then((r) => r.json())
        .then((data: { verified?: boolean }) => {
          if (data.verified) {
            setBoard((prev) => ({
              ...prev,
              hdUnlocked: true,
              unlockedAt: new Date().toISOString(),
            }));
            showToast('Dual HD Pack unlocked. Ready to download.');
          }
        })
        .catch(() => {
          // Silently ignore verification network issues
        })
        .finally(() => {
          window.history.replaceState({}, '', window.location.pathname);
        });
    }
  }, []);

  const setTheme = (theme: BoardThemeId) => {
    setBoard((prev) => ({ ...prev, theme }));
  };

  const handleAddGoal = (goal: GoalItem) => {
    setBoard((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
    showToast(`Pinned "${goal.title}"`);
  };

  const handleUpdateGoal = (id: string, patch: Partial<GoalItem>) => {
    setBoard((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const handleDeleteGoal = (id: string) => {
    setBoard((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
    if (selectedGoalId === id) setSelectedGoalId(null);
  };

  const handleUpdatePlacement = (id: string, device: DeviceTarget, next: ItemPlacement) => {
    setBoard((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, [device]: next } : g)),
    }));
  };

  const handleBringToFront = (id: string, device: DeviceTarget) => {
    setBoard((prev) => {
      const maxZ = prev.goals.reduce((m, g) => Math.max(m, g[device].zIndex), 1);
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, [device]: { ...g[device], zIndex: maxZ + 1 } } : g
        ),
      };
    });
  };

  const handleShuffleLayout = () => {
    const nextSeed = layoutSeed + 1;
    setLayoutSeed(nextSeed);
    setBoard((prev) => ({
      ...prev,
      goals: applyAutoLayout(
        prev.goals,
        studioView === 'dual' ? 'both' : studioView,
        nextSeed
      ),
    }));
    showToast('Rebalanced pins');
  };

  const handleUseTemplate = (tpl: ShowcaseTemplate) => {
    setBoard((prev) => ({
      ...prev,
      title: tpl.boardTitle,
      showTitle: true,
      theme: tpl.theme,
      goals: tpl.goals,
    }));
    setSelectedGoalId(tpl.goals[0]?.id || null);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast(`Loaded "${tpl.title}"`);
  };

  const handleExport = async (device: DeviceTarget, hd: boolean) => {
    if (hd && !board.hdUnlocked) {
      setIsCheckoutOpen(true);
      return;
    }
    const key = `${device}-${hd ? 'hd' : 'preview'}`;
    setBusyExport(key);
    try {
      const filename = await downloadWallpaper(board, device, {
        hd,
        watermark: !hd,
      });
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Export failed. Try again.');
    } finally {
      setBusyExport(null);
    }
  };

  const activeTheme = THEME_MAP[board.theme];

  return (
    <div className="fixate-atmosphere min-h-screen overflow-x-hidden text-zinc-900">
      {/* Strictly 3-zone top bar */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <a
            href="#"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-zinc-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <Target className="h-4 w-4" strokeWidth={2.3} />
            </span>
            <span>Fixate</span>
          </a>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            <a href="#studio" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-900">
              Studio
            </a>
            <a href="#gallery" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-900">
              Gallery
            </a>
            <a href="#formats" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-900">
              Formats
            </a>
            <a href="#pricing" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-900">
              Pricing
            </a>
          </nav>

          <div className="flex shrink-0 items-center">
            {board.hdUnlocked ? (
              <a
                href="#studio"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>HD Unlocked</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Unlock · $1.99</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero: tactile non-overlapping MacBook + Phone side-by-side */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-6 lg:pb-24 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="max-w-xl lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600">
                <Target className="h-3.5 w-3.5 text-zinc-900" strokeWidth={2.2} />
                <span>No sign-in · stays on your device</span>
              </div>

              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.03] tracking-tight text-zinc-900 sm:text-5xl lg:text-[3.5rem]">
                Stare at it until it&apos;s real.
              </h1>

              <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
                Lock your ambitions onto your phone and MacBook as tactile pinboard wallpapers built for daily focus.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#studio"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800"
                >
                  <span>Build my pinboard</span>
                  <ArrowDown className="h-4 w-4" />
                </a>
                <a
                  href="#gallery"
                  className="glass-panel-subtle inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-medium text-zinc-800 transition hover:bg-white"
                >
                  <span>Browse gallery</span>
                </a>
              </div>

              <p className="mt-4 text-xs text-zinc-500">
                Free preview downloads · <span className="tabular-nums">$1.99</span> one-time for clean Dual HD wallpapers
              </p>

              {/* Board surface switcher */}
              <div className="mt-8">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  <span>Pinboard surface</span>
                  <span className="text-zinc-300">·</span>
                  <span className="font-medium normal-case tracking-normal text-zinc-800">
                    {activeTheme.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {THEMES.map((t) => {
                    const active = board.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        title={t.label}
                        aria-label={`Switch pinboard to ${t.label}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                          active
                            ? 'scale-105 border-zinc-900 ring-2 ring-zinc-900/20'
                            : 'border-black/15 opacity-90 hover:scale-105 hover:opacity-100'
                        }`}
                        style={{ background: t.swatchGradient }}
                      >
                        {active && (
                          <Check
                            className={`h-4 w-4 ${t.isDark ? 'text-white' : 'text-zinc-900'}`}
                            strokeWidth={2.5}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Clean side-by-side MacBook + iPhone stage */}
            <div className="relative min-w-0 lg:col-span-7">
              <div className="glass-panel rounded-[2rem] p-4 sm:p-6">
                <div className="flex items-end justify-between gap-3 sm:gap-5">
                  <div className="w-[70%] min-w-0 pb-1">
                    <BoardCanvas board={board} device="laptop" previewMode="lock" />
                  </div>
                  <div className="w-[24.5%] shrink-0">
                    <BoardCanvas board={board} device="mobile" previewMode="lock" />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-zinc-600">
                  <div className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Laptop className="h-3.5 w-3.5 text-zinc-500" />
                      <span className="font-mono tabular-nums">2560 × 1440</span>
                    </span>
                    <span className="text-zinc-300">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5 text-zinc-500" />
                      <span className="font-mono tabular-nums">1206 × 2622</span>
                    </span>
                  </div>
                  <span className="font-semibold text-zinc-800">{activeTheme.label}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Dual-Device Studio */}
        <section id="studio" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Pinboard studio
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-zinc-900">
                Arrange every pin once.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="glass-panel-subtle inline-flex items-center rounded-xl p-1">
                {(
                  [
                    { id: 'dual', label: 'Dual', icon: LayoutGrid },
                    { id: 'mobile', label: 'Phone', icon: Smartphone },
                    { id: 'laptop', label: 'MacBook', icon: Laptop },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStudioView(id)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      studioView === id
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="glass-panel-subtle inline-flex items-center rounded-xl p-1">
                {(
                  [
                    { id: 'lock', label: 'Lock' },
                    { id: 'home', label: 'Home' },
                    { id: 'canvas', label: 'Clean' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreviewMode(item.id)}
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      previewMode === item.id
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleShuffleLayout}
                className="glass-panel-subtle inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Rebalance</span>
              </button>
            </div>
          </div>

          <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
            {/* Canvas column */}
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="glass-panel overflow-hidden rounded-3xl p-4 sm:p-6">
                {studioView === 'dual' ? (
                  <div className="grid items-end gap-5 sm:grid-cols-12">
                    <div className="min-w-0 sm:col-span-8">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                        <Laptop className="h-3.5 w-3.5" />
                        <span>MacBook · drag to arrange</span>
                      </div>
                      <BoardCanvas
                        board={board}
                        device="laptop"
                        previewMode={previewMode}
                        interactive
                        showWatermark={!board.hdUnlocked}
                        showToolbar={activeDevice === 'laptop'}
                        selectedGoalId={selectedGoalId}
                        onSelectGoal={(id) => {
                          setSelectedGoalId(id);
                          if (id) setActiveDevice('laptop');
                        }}
                        onUpdatePlacement={handleUpdatePlacement}
                        onBringToFront={handleBringToFront}
                        onDeleteGoal={handleDeleteGoal}
                      />
                    </div>
                    <div className="mx-auto w-full min-w-0 max-w-[205px] sm:col-span-4 sm:max-w-none">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Phone</span>
                      </div>
                      <BoardCanvas
                        board={board}
                        device="mobile"
                        previewMode={previewMode}
                        interactive
                        showWatermark={!board.hdUnlocked}
                        showToolbar={activeDevice === 'mobile'}
                        selectedGoalId={selectedGoalId}
                        onSelectGoal={(id) => {
                          setSelectedGoalId(id);
                          if (id) setActiveDevice('mobile');
                        }}
                        onUpdatePlacement={handleUpdatePlacement}
                        onBringToFront={handleBringToFront}
                        onDeleteGoal={handleDeleteGoal}
                      />
                    </div>
                  </div>
                ) : studioView === 'mobile' ? (
                  <div className="mx-auto max-w-[300px]">
                    <BoardCanvas
                      board={board}
                      device="mobile"
                      previewMode={previewMode}
                      interactive
                      showWatermark={!board.hdUnlocked}
                      selectedGoalId={selectedGoalId}
                      onSelectGoal={setSelectedGoalId}
                      onUpdatePlacement={handleUpdatePlacement}
                      onBringToFront={handleBringToFront}
                      onDeleteGoal={handleDeleteGoal}
                    />
                  </div>
                ) : (
                  <BoardCanvas
                    board={board}
                    device="laptop"
                    previewMode={previewMode}
                    interactive
                    showWatermark={!board.hdUnlocked}
                    selectedGoalId={selectedGoalId}
                    onSelectGoal={setSelectedGoalId}
                    onUpdatePlacement={handleUpdatePlacement}
                    onBringToFront={handleBringToFront}
                    onDeleteGoal={handleDeleteGoal}
                  />
                )}
              </div>

              {/* 3×2 tactile surface switcher (full readable labels) */}
              <div className="glass-panel rounded-2xl p-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {THEMES.map((t) => {
                    const active = board.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-zinc-900 bg-white shadow-sm'
                            : 'border-zinc-900/8 bg-white/55 hover:bg-white'
                        }`}
                      >
                        <div
                          className="h-8 w-full rounded-lg border border-black/10"
                          style={{ background: t.swatchGradient }}
                        />
                        <span className="w-full truncate text-xs font-semibold text-zinc-900">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export action bar */}
              <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExport('mobile', true)}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {board.hdUnlocked ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    <span>Phone HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('laptop', true)}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {board.hdUnlocked ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    <span>MacBook HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('mobile', false)}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/10 bg-white px-3 py-2.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview PNG</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/15 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-900 hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share graphic</span>
                </button>
              </div>
            </div>

            {/* Right column: Prominent Board Title editor + Goal Editor */}
            <aside className="min-w-0 space-y-4 lg:col-span-5">
              <div className="glass-panel space-y-3 rounded-3xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Type className="h-3.5 w-3.5 text-zinc-800" />
                    <span>Board title</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoard((prev) => ({ ...prev, showTitle: !prev.showTitle }))}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-50"
                  >
                    {board.showTitle ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Visible</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Hidden</span>
                      </>
                    )}
                  </button>
                </div>

                <input
                  type="text"
                  value={board.title}
                  maxLength={32}
                  onChange={(e) =>
                    setBoard((prev) => ({ ...prev, title: sanitizeBoardTitle(e.target.value) }))
                  }
                  placeholder="e.g. LOCK IN"
                  aria-label="Vision board title"
                  className="w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 py-2.5 font-display text-base font-bold text-zinc-900 outline-none focus:border-zinc-900"
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'plate', label: 'Plaque' },
                      { id: 'bold', label: 'Bold' },
                      { id: 'clean', label: 'Minimal' },
                    ] as const
                  ).map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setBoard((prev) => ({ ...prev, titleStyle: style.id }))}
                      className={`rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${
                        board.titleStyle === style.id
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-900/10 bg-white/70 text-zinc-700 hover:bg-white'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="glass-panel rounded-3xl p-4">
                <GoalEditorPanel
                  goals={board.goals}
                  selectedGoalId={selectedGoalId}
                  onSelectGoal={setSelectedGoalId}
                  onAddGoal={handleAddGoal}
                  onUpdateGoal={handleUpdateGoal}
                  onDeleteGoal={handleDeleteGoal}
                />
              </div>
            </aside>
          </div>
        </section>

        {/* Clean non-overlapping 2-column Community Gallery */}
        <ShowcaseSection onUseTemplate={handleUseTemplate} />

        {/* Screen Formats */}
        <section id="formats" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Output dimensions
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-zinc-900">
              Sharp on every screen.
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Smartphone, title: 'Phone Lock Screen', size: '1206 × 2622', note: 'Safe space around the clock' },
              { icon: Laptop, title: 'MacBook Display', size: '2560 × 1440', note: 'Crisp QHD desktop ratio' },
              { icon: Share2, title: 'Instagram Story', size: '1080 × 1920', note: 'Paired vertical share card' },
              { icon: LayoutGrid, title: 'X / Social Post', size: '1200 × 675', note: 'Clean widescreen layout' },
            ].map((spec) => (
              <div key={spec.title} className="glass-panel rounded-2xl p-5">
                <spec.icon className="h-5 w-5 text-zinc-900" strokeWidth={1.9} />
                <h3 className="mt-3 font-display text-base font-bold text-zinc-900">
                  {spec.title}
                </h3>
                <p className="mt-1 font-mono text-xs font-medium text-zinc-700 tabular-nums">
                  {spec.size}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">{spec.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-5 pb-24 pt-12 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="glass-panel flex flex-col justify-between rounded-3xl p-7">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Free Preview
                </p>
                <div className="mt-2 font-display text-4xl font-extrabold tracking-tight text-zinc-900 tabular-nums">
                  $0
                </div>
                <p className="mt-2 text-sm text-zinc-600">
                  Design your entire pinboard instantly in your browser. Zero accounts, zero friction.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-zinc-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-zinc-500" />
                    <span>All 6 tactile pinboard surfaces</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-zinc-500" />
                    <span>Private · saved on your device</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-zinc-500" />
                    <span>Watermarked preview exports</span>
                  </li>
                </ul>
              </div>
              <a
                href="#studio"
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-900/15 bg-white px-4 py-3 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
              >
                <span>Open studio</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="glass-panel flex flex-col justify-between rounded-3xl border-zinc-900/20 bg-zinc-900/[0.03] p-7">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-900">
                  Dual HD Pack
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold tracking-tight text-zinc-900 tabular-nums">
                    $1.99
                  </span>
                  <span className="text-xs text-zinc-500">one-time</span>
                </div>
                <p className="mt-2 text-sm text-zinc-600">
                  Remove the watermark and download crisp, high-resolution wallpapers for both your phone and MacBook.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-zinc-800">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-700" />
                    <span>Clean Phone HD (<span className="font-mono text-xs tabular-nums">1206 × 2622</span>)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-700" />
                    <span>Clean MacBook HD (<span className="font-mono text-xs tabular-nums">2560 × 1440</span>)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-700" />
                    <span>Clean social share graphics</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(true)}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                <Sparkles className="h-4 w-4" />
                <span>{board.hdUnlocked ? 'Already unlocked' : 'Unlock Dual HD · $1.99'}</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900/8 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="inline-flex items-center gap-2 font-display text-sm font-bold text-zinc-900">
            <Target className="h-4 w-4" />
            <span>Fixate</span>
          </div>
          <p>Phone &amp; MacBook pinboard wallpapers · powered by Dodo Payments</p>
        </div>
      </footer>

      <CheckoutModal
        isOpen={isCheckoutOpen}
        theme={board.theme}
        boardTitle={board.title}
        onClose={() => setIsCheckoutOpen(false)}
        onUnlockSuccess={() => {
          setBoard((prev) => ({
            ...prev,
            hdUnlocked: true,
            unlockedAt: new Date().toISOString(),
          }));
          setIsCheckoutOpen(false);
          showToast('Dual HD unlocked. Clean downloads are ready.');
        }}
      />

      <ShareModal
        isOpen={isShareOpen}
        board={board}
        onClose={() => setIsShareOpen(false)}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-zinc-900/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
