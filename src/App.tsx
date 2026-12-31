import {
  ArrowDown,
  Check,
  Download,
  Eye,
  EyeOff,
  Instagram,
  Laptop,
  LayoutGrid,
  Share2,
  Shuffle,
  Smartphone,
  Type,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { FuturisticCursor } from './components/FuturisticCursor';
import { GoalEditorPanel } from './components/GoalEditorPanel';
import { OnboardingWizard } from './components/OnboardingWizard';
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
import { downloadShareGraphic, downloadWallpaper } from './utils/canvasExporter';
import { trackEvent } from './lib/analytics';

const STORAGE_KEY = 'arcboard_state_v2';

const DEFAULT_BOARD: BoardState = {
  title: 'LOCK IN',
  showTitle: true,
  titleStyle: 'plate',
  theme: 'drafting_white',
  goals: DEFAULT_GOALS,
};

function loadLocalBoard(): BoardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BOARD;
    const parsed = JSON.parse(raw) as Partial<BoardState>;
    const theme = parsed.theme && THEME_MAP[parsed.theme] ? parsed.theme : 'drafting_white';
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
    };
  } catch {
    return DEFAULT_BOARD;
  }
}

function BrandWordmark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const sizeClass = size === 'sm' ? 'text-[1.2rem]' : 'text-[1.6rem]';
  return (
    <span className={`${sizeClass} inline-flex items-baseline leading-none select-none`}>
      <span className="brand-wordmark">Arc</span>
      <span className="brand-wordmark-accent">Board</span>
      <span className="ml-[2px] inline-block h-[0.22em] w-[0.22em] rounded-full bg-zinc-950" />
    </span>
  );
}

function XGlyph({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export default function App() {
  const [board, setBoard] = useState<BoardState>(loadLocalBoard);
  const [studioView, setStudioView] = useState<StudioViewMode>('dual');
  const [activeDevice, setActiveDevice] = useState<DeviceTarget>('laptop');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('lock');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(DEFAULT_GOALS[0]?.id || null);
  const [layoutSeed, setLayoutSeed] = useState(0);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [busyExport, setBusyExport] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    void trackEvent('page_view', { theme: board.theme });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
    } catch {
      // Ignore quota errors with large uploaded images
    }
  }, [board]);

  const setTheme = (theme: BoardThemeId) => {
    setBoard((prev) => ({ ...prev, theme }));
    void trackEvent('theme_change', { theme, detail: THEME_MAP[theme]?.label });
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
    setBoard({
      title: tpl.boardTitle,
      showTitle: true,
      titleStyle: 'plate',
      theme: tpl.theme,
      goals: tpl.goals,
    });
    setSelectedGoalId(tpl.goals[0]?.id || null);
    void trackEvent('template_load', { theme: tpl.theme, detail: tpl.title });
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast(`Loaded "${tpl.title}"`);
  };

  const handleOnboardingGenerate = (payload: {
    title: string;
    theme: BoardThemeId;
    goals: GoalItem[];
  }) => {
    setBoard({
      title: payload.title,
      showTitle: true,
      titleStyle: 'plate',
      theme: payload.theme,
      goals: payload.goals,
    });
    setSelectedGoalId(payload.goals[0]?.id || null);
    void trackEvent('wizard_generate', {
      theme: payload.theme,
      detail: `${payload.goals.length} goals`,
    });
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast('Your ArcBoard is ready — download free HD below!');
  };

  const handleExportDevice = async (device: DeviceTarget) => {
    setBusyExport(device);
    try {
      const filename = await downloadWallpaper(board, device);
      void trackEvent(device === 'mobile' ? 'download_phone' : 'download_laptop', {
        theme: board.theme,
        detail: `${board.goals.length} pins`,
      });
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Export failed. Try again.');
    } finally {
      setBusyExport(null);
    }
  };

  const handleExportSocial = async (format: 'ig_story' | 'x_post') => {
    setBusyExport(format);
    try {
      const filename = await downloadShareGraphic(board, format);
      void trackEvent(format === 'ig_story' ? 'download_ig_story' : 'download_x_post', {
        theme: board.theme,
        detail: format,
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
    <div className="arcboard-atmosphere min-h-screen overflow-x-hidden text-zinc-950">
      <FuturisticCursor />

      {/* Full-width minimalist header with bold monochrome ArcBoard wordmark */}
      <header className="glass-nav sticky top-0 z-40 w-full">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-12 xl:px-16">
          <a href="#" className="inline-flex shrink-0 items-center whitespace-nowrap">
            <BrandWordmark />
          </a>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
            <a href="#quick-build" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-950">
              Quick build
            </a>
            <a href="#studio" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-950">
              Studio
            </a>
            <a href="#gallery" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-950">
              Gallery
            </a>
            <a href="#formats" className="whitespace-nowrap text-sm font-medium text-zinc-600 transition hover:text-zinc-950">
              Formats
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href="#studio"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download HD</span>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Full-width Hero with overlapping iPhone above MacBook Pro notch display */}
        <section className="yc-grid-backdrop relative w-full overflow-x-clip px-5 pb-16 pt-12 sm:px-8 lg:px-12 xl:px-16 lg:pb-24 lg:pt-16">
          <div className="grid w-full items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="enter-rise max-w-2xl min-w-0 lg:col-span-5">
              <h1 className="font-display text-4xl font-extrabold leading-[0.98] tracking-[-0.04em] text-zinc-950 sm:text-6xl lg:text-[4.25rem]">
                See the year you&apos;re building.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg">
                Map your ambitions into calm, tactile pinboard wallpapers for your phone and MacBook.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#quick-build"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-zinc-950 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-zinc-800"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>Build in 2 steps</span>
                </a>
                <a
                  href="#studio"
                  className="glass-panel-subtle inline-flex items-center gap-2 whitespace-nowrap rounded-2xl px-5 py-3.5 text-sm font-semibold text-zinc-900 transition hover:-translate-y-0.5 hover:bg-white"
                >
                  <span>Open studio</span>
                  <ArrowDown className="h-4 w-4" />
                </a>
              </div>

              {/* 8-surface switcher */}
              <div className="mt-10 enter-rise-delay-1">
                <div className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  <span>Surface</span>
                  <span className="text-zinc-300">·</span>
                  <span className="font-semibold normal-case tracking-normal text-zinc-900">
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
                        aria-label={`Switch surface to ${t.label}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-200 ${
                          active
                            ? 'scale-110 border-zinc-950 ring-2 ring-zinc-950/25'
                            : 'border-black/15 opacity-90 hover:scale-105 hover:opacity-100'
                        }`}
                        style={{ background: t.swatchGradient }}
                      >
                        {active && (
                          <Check
                            className={`h-4 w-4 ${t.isDark ? 'text-white' : 'text-zinc-950'}`}
                            strokeWidth={2.6}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Hero Stage: MacBook Pro screen-only (with camera notch) + overlapping iPhone in front */}
            <div className="enter-rise-delay-2 relative min-w-0 lg:col-span-7">
              <div className="relative mx-auto w-full pb-[7%] pr-[8%] sm:pb-[6%] sm:pr-[10%]">
                {/* MacBook Pro 16" Display Only with notch & live cursor glide */}
                <div className="hero-float-laptop w-full min-w-0">
                  <BoardCanvas
                    board={board}
                    device="laptop"
                    previewMode="lock"
                    showDemoCursor
                  />
                </div>

                {/* iPhone dramatically overlapping ABOVE the lower-right corner of the MacBook screen */}
                <div className="hero-float-phone absolute bottom-0 right-0 z-30 w-[25.5%] min-w-[96px] max-w-[220px]">
                  <BoardCanvas
                    board={board}
                    device="mobile"
                    previewMode="lock"
                    showDemoCursor
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-zinc-600">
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
                <span className="font-semibold text-zinc-900">{activeTheme.label}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Effortless 2-Step Guided Onboarding Wizard for first-time visitors */}
        <OnboardingWizard
          initialTheme={board.theme}
          initialTitle={board.title}
          onGenerateBoard={handleOnboardingGenerate}
        />

        {/* Full-Width Interactive Dual-Device Studio */}
        <section id="studio" className="w-full px-5 py-16 sm:px-8 lg:px-12 xl:px-16 lg:py-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Pinboard studio
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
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
                        ? 'bg-zinc-950 text-white'
                        : 'text-zinc-600 hover:text-zinc-950'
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
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleShuffleLayout}
                className="glass-panel-subtle inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Rebalance</span>
              </button>
            </div>
          </div>

          <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
            {/* Canvas column */}
            <div className="min-w-0 space-y-4 lg:col-span-7 xl:col-span-8">
              <div className="glass-panel overflow-hidden rounded-3xl p-4 sm:p-6">
                {studioView === 'dual' ? (
                  <div className="grid items-end gap-5 sm:grid-cols-12">
                    <div className="min-w-0 sm:col-span-8 lg:col-span-9">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                        <Laptop className="h-3.5 w-3.5" />
                        <span>MacBook · drag any card to arrange</span>
                      </div>
                      <BoardCanvas
                        board={board}
                        device="laptop"
                        previewMode={previewMode}
                        interactive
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
                    <div className="mx-auto w-full min-w-0 max-w-[215px] sm:col-span-4 lg:col-span-3 sm:max-w-none">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Phone</span>
                      </div>
                      <BoardCanvas
                        board={board}
                        device="mobile"
                        previewMode={previewMode}
                        interactive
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
                  <div className="mx-auto max-w-[310px]">
                    <BoardCanvas
                      board={board}
                      device="mobile"
                      previewMode={previewMode}
                      interactive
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
                    selectedGoalId={selectedGoalId}
                    onSelectGoal={setSelectedGoalId}
                    onUpdatePlacement={handleUpdatePlacement}
                    onBringToFront={handleBringToFront}
                    onDeleteGoal={handleDeleteGoal}
                  />
                )}
              </div>

              {/* 4×2 blueprint & tactile surface switcher */}
              <div className="glass-panel rounded-2xl p-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {THEMES.map((t) => {
                    const active = board.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-all duration-200 ${
                          active
                            ? 'border-zinc-950 bg-white ring-2 ring-zinc-950/15 shadow-sm'
                            : 'border-zinc-900/8 bg-white/60 hover:-translate-y-0.5 hover:bg-white'
                        }`}
                      >
                        <div className={`h-8 w-full rounded-lg border border-black/10 ${t.surfaceClass}`} />
                        <span className="w-full truncate text-xs font-semibold text-zinc-950">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Free HD Export Bar with Direct Phone, MacBook, Instagram Story & X Post downloads */}
              <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportDevice('mobile')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{busyExport === 'mobile' ? 'Rendering...' : 'Phone HD'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportDevice('laptop')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{busyExport === 'laptop' ? 'Rendering...' : 'MacBook HD'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('ig_story')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/15 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:-translate-y-0.5 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    <span>{busyExport === 'ig_story' ? 'Rendering...' : 'IG Story'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('x_post')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/15 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:-translate-y-0.5 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60"
                  >
                    <XGlyph className="h-3 w-3" />
                    <span>{busyExport === 'x_post' ? 'Rendering...' : 'X Post'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsShareOpen(true);
                    void trackEvent('share_open', { theme: board.theme });
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-900/12 bg-zinc-50 px-3.5 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-950 hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share caption</span>
                </button>
              </div>
            </div>

            {/* Right column: Board Title editor + Goal Editor */}
            <aside className="min-w-0 space-y-4 lg:col-span-5 xl:col-span-4">
              <div className="glass-panel space-y-3 rounded-3xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    <Type className="h-3.5 w-3.5 text-zinc-900" />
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
                  className="w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 py-2.5 font-display text-base font-bold text-zinc-950 outline-none focus:border-zinc-950"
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
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-900/10 bg-white/75 text-zinc-700 hover:bg-white'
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

        {/* Full-Width 6-Template Community Gallery */}
        <ShowcaseSection onUseTemplate={handleUseTemplate} />

        {/* Full-Width Output Dimensions */}
        <section id="formats" className="w-full px-5 pb-24 pt-12 sm:px-8 lg:px-12 xl:px-16">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Output dimensions
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
              Free HD on every screen.
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Smartphone, title: 'Phone Lock Screen', size: '1206 × 2622', note: 'Clean PNG · safe clock zone' },
              { icon: Laptop, title: 'MacBook Display', size: '2560 × 1440', note: 'Clean PNG · crisp QHD ratio' },
              { icon: Instagram, title: 'Instagram Story / Post', size: '1080 × 1920', note: 'Paired vertical share card' },
              { icon: XGlyph, title: 'X / Social Post', size: '1200 × 675', note: 'Widescreen launch card' },
            ].map((spec) => (
              <div key={spec.title} className="glass-panel rounded-2xl p-6 transition hover:-translate-y-0.5">
                <spec.icon className="h-5 w-5 text-zinc-950" />
                <h3 className="mt-4 font-display text-base font-bold text-zinc-950">
                  {spec.title}
                </h3>
                <p className="mt-1 font-mono text-xs font-semibold text-zinc-700 tabular-nums">
                  {spec.size}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">{spec.note}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-zinc-900/8 px-5 py-10 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex flex-col items-center justify-between gap-4 text-xs text-zinc-500 sm:flex-row">
          <BrandWordmark size="sm" />
          <p>Free blueprint &amp; pinboard wallpapers for phone, MacBook, Instagram &amp; X</p>
        </div>
      </footer>

      <ShareModal
        isOpen={isShareOpen}
        board={board}
        onClose={() => setIsShareOpen(false)}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-zinc-950/95 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
