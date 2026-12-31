import {
  ArrowDown,
  Check,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Instagram,
  Laptop,
  LayoutGrid,
  Share2,
  Shuffle,
  Smartphone,
  Sparkles,
  Type,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { FuturisticCursor } from './components/FuturisticCursor';
import { GoalEditorPanel } from './components/GoalEditorPanel';
import { OnboardingWizard } from './components/OnboardingWizard';
import { ShareModal } from './components/ShareModal';
import { ShowcaseSection } from './components/ShowcaseSection';
import { DEFAULT_GOALS, THEMES, THEME_MAP } from './data/presets';
import { trackEvent } from './lib/analytics';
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
import { applyAutoLayout, sanitizeBoardTitle, stripEphemeralImages } from './utils/boardLogic';
import {
  downloadBoardPdf,
  downloadShareGraphic,
  downloadWallpaper,
} from './utils/canvasExporter';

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
    const loadedGoals =
      Array.isArray(parsed.goals) && parsed.goals.length > 0
        ? stripEphemeralImages(parsed.goals)
        : DEFAULT_GOALS;
    return {
      title: typeof parsed.title === 'string' ? sanitizeBoardTitle(parsed.title) : 'LOCK IN',
      showTitle: typeof parsed.showTitle === 'boolean' ? parsed.showTitle : true,
      titleStyle,
      theme,
      goals: loadedGoals,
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
  const [showFloatingStudioCta, setShowFloatingStudioCta] = useState(true);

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

  // Hide the bottom-center floating Open studio button once user scrolls into Studio
  useEffect(() => {
    const onScroll = () => {
      const studioEl = document.getElementById('studio');
      if (!studioEl) return;
      const rect = studioEl.getBoundingClientRect();
      setShowFloatingStudioCta(rect.top > window.innerHeight * 0.45);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    try {
      // Never persist browser-fetched internet photos; they disappear on refresh
      const persistable: BoardState = {
        ...board,
        goals: stripEphemeralImages(board.goals),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore quota errors with large uploaded images
    }
  }, [board]);

  const setTheme = (theme: BoardThemeId) => {
    setBoard((prev) => ({ ...prev, theme }));
    void trackEvent('theme_change', { theme, detail: THEME_MAP[theme]?.label });
  };

  const handleAddGoal = (goal: GoalItem) => {
    setBoard((prev) => {
      const nextGoals = [...prev.goals, goal];
      // Reflow automatically when crossing from the 6-card grid into the compact 2x4 / 4x2 grid
      // so the new 7th pin never lands on top of an existing card.
      const layoutGoals =
        prev.goals.length <= 6 && nextGoals.length > 6
          ? applyAutoLayout(nextGoals, 'both')
          : nextGoals;
      return { ...prev, goals: layoutGoals };
    });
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
    showToast('Your ArcBoard is ready. Download free HD or PDF below.');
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

  const handleExportPdf = async () => {
    setBusyExport('pdf');
    try {
      const filename = await downloadBoardPdf(board, 'landscape');
      void trackEvent('download_pdf', {
        theme: board.theme,
        detail: 'landscape',
      });
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('PDF export failed. Try again.');
    } finally {
      setBusyExport(null);
    }
  };

  const activeTheme = THEME_MAP[board.theme];

  return (
    <div className="arcboard-atmosphere min-h-screen overflow-x-hidden text-zinc-950">
      <FuturisticCursor />

      {/* Full-width minimalist header */}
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
              className="inline-flex items-center gap-1.5 whitespace-nowrap bg-zinc-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download HD</span>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Full-width Hero */}
        <section className="yc-grid-backdrop relative w-full overflow-x-clip px-5 pb-20 pt-12 sm:px-8 lg:px-12 xl:px-16 lg:pb-28 lg:pt-16">
          <div className="grid w-full items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="enter-rise max-w-2xl min-w-0 lg:col-span-5">
              <h1 className="font-display text-4xl font-extrabold leading-[0.98] tracking-[-0.04em] text-zinc-950 sm:text-6xl lg:text-[4.25rem]">
                See the year you&apos;re building.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg">
                Map your ambitions into calm, tactile pinboard wallpapers for your phone and laptop.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#quick-build"
                  className="inline-flex items-center gap-2 whitespace-nowrap bg-zinc-950 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-zinc-800"
                >
                  <Sparkles className="sparkle-icon-loop h-4 w-4" />
                  <span>Build in 2 steps</span>
                </a>
              </div>

              {/* 8-surface switcher */}
              <div className="enter-rise-delay-1 mt-10">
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
                        className={`flex h-9 w-9 items-center justify-center border transition-all duration-200 ${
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

            {/* Hero Stage: Laptop display + overlapping phone */}
            <div className="enter-rise-delay-2 relative min-w-0 lg:col-span-7">
              <div className="relative mx-auto w-full pb-[7%] pr-[8%] sm:pb-[6%] sm:pr-[10%]">
                <div className="hero-float-laptop w-full min-w-0">
                  <BoardCanvas
                    board={board}
                    device="laptop"
                    previewMode="lock"
                    showDemoCursor
                  />
                </div>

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

        {/* 01 / Guided 2-Step Onboarding Wizard */}
        <OnboardingWizard
          initialTheme={board.theme}
          initialTitle={board.title}
          onGenerateBoard={handleOnboardingGenerate}
        />

        {/* 02 / Flat Swiss-Editorial Interactive Pinboard Studio */}
        <section id="studio" className="w-full bg-[#f5f5f3]">
          <div className="grid w-full border-b border-zinc-950/12 lg:grid-cols-12">
            <div className="flex items-start border-b border-zinc-950/10 px-5 py-10 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-12 xl:px-16">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-zinc-500 tabular-nums">
                02 / STUDIO
              </span>
            </div>

            <div className="flex flex-col justify-between gap-5 px-5 py-10 sm:px-8 lg:col-span-9 lg:px-12 lg:py-12 xl:flex-row xl:items-end xl:px-16">
              <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 sm:text-[2.5rem] whitespace-nowrap">
                Arrange every pin once.
              </h2>

              <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
                <div className="inline-flex shrink-0 items-center border border-zinc-950/15 bg-white">
                  {(
                    [
                      { id: 'dual', label: 'Dual', icon: LayoutGrid },
                      { id: 'mobile', label: 'Phone', icon: Smartphone },
                      { id: 'laptop', label: 'Laptop', icon: Laptop },
                    ] as const
                  ).map(({ id, label, icon: Icon }, idx) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setStudioView(id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-xs font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12' : ''
                      } ${
                        studioView === id
                          ? 'bg-zinc-950 text-white'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="inline-flex shrink-0 items-center border border-zinc-950/15 bg-white">
                  {(
                    [
                      { id: 'lock', label: 'Lock' },
                      { id: 'home', label: 'Home' },
                      { id: 'canvas', label: 'Clean' },
                    ] as const
                  ).map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreviewMode(item.id)}
                      className={`whitespace-nowrap px-2.5 py-2 text-xs font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12' : ''
                      } ${
                        previewMode === item.id
                          ? 'bg-zinc-950 text-white'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleShuffleLayout}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-zinc-950/15 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Rebalance</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid w-full items-stretch lg:grid-cols-12">
            {/* Left Canvas & Exports */}
            <div className="min-w-0 border-b border-zinc-950/12 lg:col-span-7 lg:border-b-0 lg:border-r xl:col-span-8">
              <div className="border-b border-zinc-950/10 bg-[#ecece8] p-5 sm:p-8 lg:p-10">
                {studioView === 'dual' ? (
                  <div className="grid items-end gap-6 sm:grid-cols-12">
                    <div className="min-w-0 sm:col-span-8 lg:col-span-9">
                      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                        <Laptop className="h-3.5 w-3.5" />
                        <span>Laptop HD · drag pins to arrange</span>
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
                      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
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

              {/* Ruled 4x2 surface strip */}
              <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 border-b border-zinc-950/10 bg-white sm:grid-cols-4">
                {THEMES.map((t) => {
                  const active = board.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`flex flex-col items-start gap-2 p-3.5 text-left transition ${
                        active ? 'bg-zinc-950 text-white' : 'bg-white text-zinc-950 hover:bg-[#fafaf8]'
                      }`}
                    >
                      <div
                        className={`h-7 w-full border ${
                          active ? 'border-white/30' : 'border-black/15'
                        } ${t.surfaceClass}`}
                      />
                      <span className="w-full truncate text-xs font-semibold">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Flat Export Toolbar: Phone HD, Laptop HD, Print PDF, IG Story, X Post & Share/Carousel */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fafaf8] px-5 py-4 sm:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportDevice('mobile')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{busyExport === 'mobile' ? 'Rendering...' : 'Phone HD'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportDevice('laptop')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{busyExport === 'laptop' ? 'Rendering...' : 'Laptop HD'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950 bg-white px-3.5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-950 hover:text-white disabled:opacity-60"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>{busyExport === 'pdf' ? 'Building...' : 'Print PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('ig_story')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    <span>{busyExport === 'ig_story' ? 'Rendering...' : 'IG Story'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('x_post')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60"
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
                  className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Carousel &amp; print</span>
                </button>
              </div>
            </div>

            {/* Right Inspector Rail */}
            <aside className="min-w-0 bg-[#fafaf8] lg:col-span-5 xl:col-span-4">
              <div className="space-y-3 border-b border-zinc-950/12 bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Type className="h-3.5 w-3.5 text-zinc-950" />
                    <span>Board title</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoard((prev) => ({ ...prev, showTitle: !prev.showTitle }))}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-100"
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
                  className="w-full border-b border-zinc-950/25 bg-transparent px-0 py-2 font-display text-lg font-extrabold text-zinc-950 outline-none focus:border-zinc-950"
                />

                <div className="grid grid-cols-3 border border-zinc-950/15">
                  {(
                    [
                      { id: 'plate', label: 'Plaque' },
                      { id: 'bold', label: 'Bold' },
                      { id: 'clean', label: 'Minimal' },
                    ] as const
                  ).map((style, idx) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setBoard((prev) => ({ ...prev, titleStyle: style.id }))}
                      className={`py-1.5 text-xs font-semibold transition ${
                        idx !== 0 ? 'border-l border-zinc-950/12' : ''
                      } ${
                        board.titleStyle === style.id
                          ? 'bg-zinc-950 text-white'
                          : 'bg-white text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 sm:p-6">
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

        {/* 03 / Swiss Contact-Sheet Gallery */}
        <ShowcaseSection onUseTemplate={handleUseTemplate} />

        {/* 04 / Ruled Specification Ledger (replaces generic 4-card icon grid) */}
        <section id="formats" className="w-full bg-[#f5f5f3]">
          <div className="grid w-full border-b border-zinc-950/12 lg:grid-cols-12">
            <div className="flex items-start border-b border-zinc-950/10 px-5 py-10 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-14 xl:px-16">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-zinc-500 tabular-nums">
                04 / SPECS
              </span>
            </div>

            <div className="px-5 py-10 sm:px-8 lg:col-span-9 lg:px-12 lg:py-14 xl:px-16">
              <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 sm:text-[2.65rem]">
                Export specs.
              </h2>

              <div className="mt-8 divide-y divide-zinc-950/12 border-y border-zinc-950/12">
                {[
                  {
                    index: '01',
                    title: 'Phone Lock Screen',
                    size: '1206 × 2622 px',
                    format: 'PNG',
                    note: 'Safe top clock zone, watermark free.',
                  },
                  {
                    index: '02',
                    title: 'Laptop HD',
                    size: '2560 × 1440 px',
                    format: 'PNG',
                    note: 'Crisp 16:9 widescreen wallpaper.',
                  },
                  {
                    index: '03',
                    title: 'Instagram Story',
                    size: '1080 × 1920 px',
                    format: 'PNG',
                    note: 'Single framed mobile board ready for stories.',
                  },
                  {
                    index: '04',
                    title: 'X Post & Carousel',
                    size: '1200 × 675 px',
                    format: 'PNG',
                    note: 'Single laptop board or 2 swipeable slides.',
                  },
                  {
                    index: '05',
                    title: 'Wall Print Poster',
                    size: '297 × 210 mm (A4)',
                    format: 'PDF',
                    note: 'Landscape by default for color room printing.',
                  },
                ].map((spec) => (
                  <div
                    key={spec.title}
                    className="grid items-baseline gap-2 py-4 sm:grid-cols-12 sm:gap-4"
                  >
                    <span className="font-mono text-xs text-zinc-400 tabular-nums sm:col-span-1">
                      {spec.index}
                    </span>
                    <span className="font-display text-base font-bold text-zinc-950 sm:col-span-4">
                      {spec.title}
                    </span>
                    <span className="font-mono text-xs font-semibold text-zinc-800 tabular-nums sm:col-span-3">
                      {spec.size}
                    </span>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 sm:col-span-1">
                      {spec.format}
                    </span>
                    <span className="text-xs text-zinc-600 sm:col-span-3 sm:text-right">
                      {spec.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-zinc-950/12 bg-white px-5 py-10 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex flex-col items-center justify-between gap-4 text-xs text-zinc-500 sm:flex-row">
          <BrandWordmark size="sm" />
          <p>Free pinboard &amp; blueprint wallpapers for phone, laptop, print, Instagram &amp; X</p>
        </div>
      </footer>

      {/* Floating bouncy bottom-center Open studio button */}
      {showFloatingStudioCta && !toast && !isShareOpen && (
        <a
          href="#studio"
          aria-label="Open studio"
          className="float-open-studio-bounce fixed bottom-6 left-1/2 z-40 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-zinc-950/15 bg-zinc-950 px-5 py-3 text-xs font-bold text-white shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)] transition hover:bg-zinc-800"
        >
          <span>Open studio</span>
          <ArrowDown className="h-3.5 w-3.5" />
        </a>
      )}

      <ShareModal
        isOpen={isShareOpen}
        board={board}
        onClose={() => setIsShareOpen(false)}
      />

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
