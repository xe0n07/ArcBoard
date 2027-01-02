import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  Check,
  Compass,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Instagram,
  Laptop,
  Layers,
  LayoutGrid,
  Moon,
  Redo2,
  RotateCcw,
  Share2,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Type,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlurredPreviewTeaser } from './components/BlurredPreviewTeaser';
import { BoardCanvas } from './components/BoardCanvas';
import { ClickBurstLayer } from './components/ClickBurstLayer';
import { GoalEditorPanel } from './components/GoalEditorPanel';
import { NewYearTicker } from './components/NewYearTicker';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SavedPinsDrawer } from './components/SavedPinsDrawer';
import { ShareModal, type ShareTab } from './components/ShareModal';
import { ShowcaseSection } from './components/ShowcaseSection';
import {
  BOARD_STYLES,
  DEFAULT_GOALS,
  SCRAPBOOK_THEMES,
  SCRAPBOOK_THEME_MAP,
  SHOWCASE_TEMPLATES,
  THEMES,
  THEME_MAP,
} from './data/presets';
import { trackEvent } from './lib/analytics';
import type {
  BoardState,
  BoardStyleId,
  BoardThemeId,
  DeviceTarget,
  GoalItem,
  ItemPlacement,
  PreviewMode,
  ScrapbookThemeId,
  ShowcaseTemplate,
  StudioViewMode,
  TitleCoords,
} from './types';
import { applyAutoLayout, sanitizeBoardTitle } from './utils/boardLogic';
import {
  downloadBoardPdf,
  downloadShareGraphic,
  downloadWallpaper,
} from './utils/canvasExporter';
import { CURSOR_CSS_VARS } from './utils/cursorAssets';
import {
  clearSavedPinsStorage,
  loadSavedPins,
  mergeSavedPins,
  persistSavedPins,
  savedPinsToGoals,
  type SavedPinRecord,
} from './utils/savedPinsVault';

const LEGACY_BOARD_STORAGE_KEY = 'arcboard_state_v2';
const UI_MODE_KEY = 'arcboard_ui_mode_v1';
const MAX_HISTORY = 40;

const HERO_ROTATE_MS = 5000;

const AUTO_DEFAULT_TITLES = new Set([
  '',
  'LOCK IN',
  '2027 GOALS',
  'TRAVEL DIARIES',
  'MY YEAR',
  'POSTCARDS 2027',
  'QUIET ARC',
  'QUIET JOURNAL',
  'AIR MAIL',
  'MEDITERRANEAN',
  'JAPAN DIARY',
  'PASSPORT LOG',
  'DESERT ROAD',
  'NORDIC ESCAPE',
]);

const DEFAULT_BOARD: BoardState = {
  title: '2027 Goals',
  year: '2027',
  showTitle: true,
  titleStyle: 'plate',
  boardStyle: 'pinboard',
  theme: 'drafting_white',
  scrapbookTheme: 'vintage_linen',
  revealDate: '2027-12-31',
  goals: DEFAULT_GOALS,
};

function templateToBoard(
  tplId: string,
  overrides?: Partial<BoardState>
): BoardState {
  const tpl = SHOWCASE_TEMPLATES.find((t) => t.id === tplId);
  if (!tpl) return { ...DEFAULT_BOARD, ...overrides };
  return {
    title: tpl.boardTitle,
    year: '2027',
    showTitle: true,
    titleStyle: 'plate',
    boardStyle: tpl.boardStyle,
    theme: tpl.theme,
    scrapbookTheme: tpl.scrapbookTheme || 'vintage_linen',
    revealDate: '2027-12-31',
    goals: tpl.goals,
    ...overrides,
  };
}

const HERO_SHOWCASES: Array<{ id: string; label: string; board: BoardState }> = [
  { id: 'pinboard', label: 'Pinboard', board: DEFAULT_BOARD },
  {
    id: 'scrapbook-passport',
    label: 'Scrapbook · Passport Navy',
    board: templateToBoard('tpl-scrapbook-passport', {
      title: 'Passport Log',
      scrapbookTheme: 'passport_navy',
    }),
  },
  {
    id: 'scrapbook-tokyo',
    label: 'Scrapbook · Tokyo Transit',
    board: templateToBoard('tpl-scrapbook-japan', {
      title: 'Japan Diary',
      scrapbookTheme: 'tokyo_transit',
    }),
  },
  {
    id: 'scrapbook-mediterranean',
    label: 'Scrapbook · Mediterranean',
    board: templateToBoard('tpl-scrapbook-mediterranean', {
      title: 'Mediterranean',
      scrapbookTheme: 'mediterranean_tile',
    }),
  },
  {
    id: 'scrapbook-linen',
    label: 'Scrapbook · Linen',
    board: templateToBoard('tpl-scrapbook-travel', {
      title: 'Travel Diaries',
      scrapbookTheme: 'vintage_linen',
    }),
  },
];

// Board intentionally opens fresh on every visit; clear any legacy saved board instance.
function clearLegacyBoardStorage() {
  try {
    localStorage.removeItem(LEGACY_BOARD_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function loadInitialDarkMode(): boolean {
  try {
    return localStorage.getItem(UI_MODE_KEY) !== 'light';
  } catch {
    return true;
  }
}

function BrandWordmark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const sizeClass = size === 'sm' ? 'text-[1.2rem]' : 'text-[1.6rem]';
  return (
    <span className={`${sizeClass} inline-flex items-baseline leading-none select-none`}>
      <span className="brand-wordmark">Arc</span>
      <span className="brand-wordmark-accent">Board</span>
      <span className="ml-[2px] inline-block h-[0.22em] w-[0.22em] rounded-full bg-zinc-950 dark:bg-[#f5f2ec]" />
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

const FAQ_ITEMS = [
  {
    q: 'Are my photos uploaded to a server?',
    a: 'No. Photos you upload stay inside your browser storage on your device. Auto-fetched web photos load only in memory and clear on refresh.',
  },
  {
    q: 'What formats can I export from ArcBoard?',
    a: 'Every phone lock screen (1206 × 2622), Laptop HD wallpaper (2560 × 1440), blurred teaser, social graphic, and printable A4 PDF exports at full resolution directly in your browser.',
  },
  {
    q: 'Will switching board styles delete my goals?',
    a: 'Never. Switching between Pinboard, Scrapbook, Mood Wall, and Gallery Frame keeps all your goals, target dates, photos, notes, and reached stamps intact.',
  },
  {
    q: 'How safe is the Share blurred teaser?',
    a: 'Before applying the paint-brush smear, frosted glass veil, or pixel mosaic, ArcBoard mathematically downscales your board to a tiny grid so text, numbers, and faces cannot be recovered.',
  },
  {
    q: 'Does my board stay saved if I come back months later?',
    a: 'Your canvas always opens fresh on each visit, and reloading warns you about unsaved changes. Any goal pins you add or edit are saved privately in your browser (local storage plus a 1-year cookie backup) so you can restore them anytime with no login.',
  },
  {
    q: 'How do I remember to reveal my board later?',
    a: 'Pick your reveal date inside Share blurred and click Add reminder to download a standard .ics calendar event for Apple Calendar, Google Calendar, or Outlook.',
  },
];

export default function App() {
  const [board, setBoard] = useState<BoardState>(DEFAULT_BOARD);
  const [isDirty, setIsDirty] = useState(false);
  const [savedPins, setSavedPins] = useState<SavedPinRecord[]>(loadSavedPins);
  const [isSavedPinsOpen, setIsSavedPinsOpen] = useState(false);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [past, setPast] = useState<BoardState[]>([]);
  const [future, setFuture] = useState<BoardState[]>([]);
  const [isDark, setIsDark] = useState<boolean>(loadInitialDarkMode);
  const [studioView, setStudioView] = useState<StudioViewMode>('dual');
  const [activeDevice, setActiveDevice] = useState<DeviceTarget>('laptop');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('lock');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(DEFAULT_GOALS[0]?.id || null);
  const [layoutSeed, setLayoutSeed] = useState(0);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareInitialTab, setShareInitialTab] = useState<ShareTab>('blur');
  const [busyExport, setBusyExport] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showFloatingStudioCta, setShowFloatingStudioCta] = useState(true);
  const lastDragCommitRef = useRef<number>(0);

  // Inject zero-lag native 3D CSS cursor assets on fine-pointer desktop devices only
  useEffect(() => {
    clearLegacyBoardStorage();
    const finePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!finePointer) return;
    const rootStyle = document.documentElement.style;
    Object.entries(CURSOR_CSS_VARS).forEach(([key, value]) => {
      rootStyle.setProperty(key, value);
    });
  }, []);

  // Warn user with browser's native "Unsaved changes" dialog when reloading/closing with edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Warm light / dark mode sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(UI_MODE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Keep lightweight text-only goal pins backed up in localStorage + 1-year cookie
  const savePinsToVault = useCallback((goalsToSave: GoalItem[]) => {
    setSavedPins((prev) => {
      const next = mergeSavedPins(prev, goalsToSave);
      persistSavedPins(next);
      return next;
    });
  }, []);

  // Helper to commit an undoable board change
  const commitBoard = useCallback((updater: (prev: BoardState) => BoardState) => {
    setBoard((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      setIsDirty(true);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setBoard((current) => {
        setFuture((f) => [current, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setBoard((current) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), current]);
        return next;
      });
      return prevFuture.slice(1);
    });
  }, []);

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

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

  // Rotate hero preview through Pinboard, Scrapbooks, Mood Wall, and Gallery Frame every 5s
  useEffect(() => {
    if (isDirty || heroHovered) return;
    const timer = window.setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % HERO_SHOWCASES.length);
    }, HERO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [isDirty, heroHovered]);

  // Hide the bottom-center floating Open Studio button before it ever overlaps the 3-step guide or section 01
  useEffect(() => {
    const onScroll = () => {
      const targetEl =
        document.getElementById('how-it-works') || document.getElementById('quick-build');
      if (!targetEl) {
        setShowFloatingStudioCta(window.scrollY < 240);
        return;
      }
      const rect = targetEl.getBoundingClientRect();
      setShowFloatingStudioCta(rect.top > window.innerHeight * 0.96);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Board instances intentionally reset on reopen/reload (no auto-persistence of board state).

  const setTheme = (theme: BoardThemeId) => {
    commitBoard((prev) => ({ ...prev, theme }));
    void trackEvent('theme_change', { theme, detail: THEME_MAP[theme]?.label });
  };

  const setBoardStyle = (boardStyle: BoardStyleId) => {
    commitBoard((prev) => {
      const normalizedTitle = prev.title.trim().toUpperCase();
      let nextTitle = prev.title;
      if (AUTO_DEFAULT_TITLES.has(normalizedTitle)) {
        if (boardStyle === 'scrapbook') nextTitle = 'Travel Diaries';
        else if (boardStyle === 'pinboard') nextTitle = '2027 Goals';
      }
      return {
        ...prev,
        title: nextTitle,
        boardStyle,
        scrapbookTheme: prev.scrapbookTheme || 'vintage_linen',
      };
    });
    void trackEvent('theme_change', { theme: board.theme, detail: `style_${boardStyle}` });
  };

  const setScrapbookTheme = (scrapbookTheme: ScrapbookThemeId) => {
    commitBoard((prev) => ({
      ...prev,
      boardStyle: 'scrapbook',
      scrapbookTheme,
    }));
    void trackEvent('theme_change', {
      theme: board.theme,
      detail: `scrapbook_${scrapbookTheme}`,
    });
  };

  const handleAddGoal = (goal: GoalItem) => {
    commitBoard((prev) => {
      const nextGoals = [...prev.goals, goal];
      const layoutGoals =
        prev.goals.length <= 6 && nextGoals.length > 6
          ? applyAutoLayout(nextGoals, 'both')
          : nextGoals;
      return { ...prev, goals: layoutGoals };
    });
    savePinsToVault([goal]);
    showToast(`Added "${goal.title}" & saved pin`);
  };

  const handleUpdateGoal = (id: string, patch: Partial<GoalItem>) => {
    const existing = board.goals.find((g) => g.id === id);
    const updatedGoal = existing ? { ...existing, ...patch } : null;
    commitBoard((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
    // Save text/style edits privately so returning users keep their pins
    const hasDurableField =
      patch.title !== undefined ||
      patch.date !== undefined ||
      patch.metric !== undefined ||
      patch.subtitle !== undefined ||
      patch.style !== undefined ||
      patch.tileKind !== undefined ||
      patch.bucket !== undefined;
    if (updatedGoal && hasDurableField) {
      savePinsToVault([updatedGoal]);
    }
  };

  const handleDeleteGoal = (id: string) => {
    commitBoard((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
    if (selectedGoalId === id) setSelectedGoalId(null);
  };

  const handleUpdatePlacement = (id: string, device: DeviceTarget, next: ItemPlacement) => {
    const now = Date.now();
    if (now - lastDragCommitRef.current > 450) {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), board]);
      setFuture([]);
      lastDragCommitRef.current = now;
    }
    setIsDirty(true);
    setBoard((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, [device]: next } : g)),
    }));
  };

  const handleUpdateTitlePosition = (device: DeviceTarget, pos: TitleCoords) => {
    const now = Date.now();
    if (now - lastDragCommitRef.current > 450) {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), board]);
      setFuture([]);
      lastDragCommitRef.current = now;
    }
    setIsDirty(true);
    setBoard((prev) => ({
      ...prev,
      titlePosition: {
        ...prev.titlePosition,
        [device]: pos,
      },
    }));
  };

  const handleResetTitlePosition = () => {
    commitBoard((prev) => ({
      ...prev,
      titlePosition: undefined,
    }));
    showToast('Board title reset to center');
  };

  const handleBringToFront = (id: string, device: DeviceTarget) => {
    commitBoard((prev) => {
      const maxZ = prev.goals.reduce((m, g) => Math.max(m, g[device].zIndex), 1);
      return {
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id ? { ...g, [device]: { ...g[device], zIndex: maxZ + 1 } } : g
        ),
      };
    });
  };

  const handleReorderGoals = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    commitBoard((prev) => {
      const fromIndex = prev.goals.findIndex((g) => g.id === fromId);
      const toIndex = prev.goals.findIndex((g) => g.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const nextGoals = [...prev.goals];
      const temp = nextGoals[fromIndex];
      nextGoals[fromIndex] = nextGoals[toIndex];
      nextGoals[toIndex] = temp;
      return { ...prev, goals: nextGoals };
    });
    showToast('Swapped tile position');
  };

  const handleShuffleLayout = () => {
    const nextSeed = layoutSeed + 1;
    setLayoutSeed(nextSeed);
    commitBoard((prev) => ({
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
    commitBoard((prev) => ({
      ...prev,
      title: tpl.boardTitle,
      showTitle: true,
      titleStyle: 'plate',
      titlePosition: undefined,
      boardStyle: tpl.boardStyle,
      theme: tpl.theme,
      scrapbookTheme: tpl.scrapbookTheme || prev.scrapbookTheme || 'vintage_linen',
      goals: tpl.goals,
    }));
    setSelectedGoalId(tpl.goals[0]?.id || null);
    void trackEvent('template_load', { theme: tpl.theme, detail: `${tpl.boardStyle}_${tpl.title}` });
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast(`Loaded "${tpl.title}"`);
  };

  const handleStartTravelDiary = () => {
    const travelTpl =
      SHOWCASE_TEMPLATES.find((t) => t.id === 'tpl-scrapbook-passport') ||
      SHOWCASE_TEMPLATES.find((t) => t.boardStyle === 'scrapbook');
    if (travelTpl) {
      commitBoard((prev) => ({
        ...prev,
        title: 'Travel Diaries',
        showTitle: true,
        titleStyle: 'plate',
        titlePosition: undefined,
        boardStyle: 'scrapbook',
        theme: travelTpl.theme,
        scrapbookTheme: travelTpl.scrapbookTheme || 'passport_navy',
        goals: travelTpl.goals,
      }));
      setSelectedGoalId(travelTpl.goals[0]?.id || null);
      void trackEvent('template_load', { theme: travelTpl.theme, detail: 'hero_start_travel_diary' });
    } else {
      setBoardStyle('scrapbook');
    }
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast('Travel Diary ready — pick from 12 themes or swap your photos.');
  };

  const handleOnboardingGenerate = (payload: {
    title: string;
    boardStyle: BoardStyleId;
    theme: BoardThemeId;
    scrapbookTheme?: ScrapbookThemeId;
    goals: GoalItem[];
  }) => {
    commitBoard((prev) => ({
      ...prev,
      title: payload.title,
      showTitle: true,
      titleStyle: 'plate',
      titlePosition: undefined,
      boardStyle: payload.boardStyle,
      theme: payload.theme,
      scrapbookTheme: payload.scrapbookTheme || prev.scrapbookTheme || 'vintage_linen',
      goals: payload.goals,
    }));
    savePinsToVault(payload.goals);
    setSelectedGoalId(payload.goals[0]?.id || null);
    void trackEvent('wizard_generate', {
      theme: payload.theme,
      detail: `${payload.boardStyle}_${payload.goals.length}goals`,
    });
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
    showToast('Your ArcBoard is ready. Pins saved privately in this browser.');
  };

  const handleSaveCurrentPins = () => {
    savePinsToVault(board.goals);
    showToast(`Saved ${board.goals.length} pins in this browser`);
  };

  const handleAddSavedPin = (record: SavedPinRecord) => {
    const [restored] = savedPinsToGoals([record], layoutSeed + board.goals.length);
    if (!restored) return;
    commitBoard((prev) => ({
      ...prev,
      goals: applyAutoLayout([...prev.goals, restored], 'both', layoutSeed),
    }));
    setSelectedGoalId(restored.id);
    showToast(`Added "${record.title}"`);
  };

  const handleRestoreAllSavedPins = () => {
    if (savedPins.length === 0) return;
    const restoredGoals = savedPinsToGoals(savedPins, layoutSeed);
    commitBoard((prev) => ({
      ...prev,
      goals: restoredGoals,
    }));
    setSelectedGoalId(restoredGoals[0]?.id || null);
    showToast(`Restored ${restoredGoals.length} saved pins`);
  };

  const handleRemoveSavedPin = (id: string) => {
    setSavedPins((prev) => {
      const next = prev.filter((p) => p.id !== id);
      persistSavedPins(next);
      return next;
    });
  };

  const handleClearAllSavedPins = () => {
    setSavedPins([]);
    clearSavedPinsStorage();
    showToast('Cleared saved pins from this browser');
  };

  const handleExportDevice = async (device: DeviceTarget) => {
    setBusyExport(device);
    try {
      const filename = await downloadWallpaper(board, device);
      void trackEvent(device === 'mobile' ? 'download_phone' : 'download_laptop', {
        theme: board.theme,
        detail: `${board.boardStyle}_${board.goals.length}`,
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
        detail: `${board.boardStyle}_${format}`,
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
        detail: `${board.boardStyle}_landscape`,
      });
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('PDF export failed. Try again.');
    } finally {
      setBusyExport(null);
    }
  };

  const openShareModal = (tab: ShareTab) => {
    setShareInitialTab(tab);
    setIsShareOpen(true);
    void trackEvent('share_open', { theme: board.theme, detail: tab });
  };

  const activeTheme = THEME_MAP[board.theme];
  const activeScrapbookTheme = SCRAPBOOK_THEME_MAP[board.scrapbookTheme || 'vintage_linen'];
  const activeBoardStyle = BOARD_STYLES.find((s) => s.id === board.boardStyle) || BOARD_STYLES[0];
  const heroBoard = isDirty ? board : HERO_SHOWCASES[heroSlideIndex].board;
  const heroStyleMeta = BOARD_STYLES.find((s) => s.id === heroBoard.boardStyle) || BOARD_STYLES[0];
  const heroSurfaceLabel =
    heroBoard.boardStyle === 'pinboard'
      ? THEME_MAP[heroBoard.theme]?.label
      : heroBoard.boardStyle === 'scrapbook'
      ? SCRAPBOOK_THEME_MAP[heroBoard.scrapbookTheme || 'vintage_linen']?.label
      : '';

  return (
    <div className="arcboard-atmosphere min-h-screen overflow-x-clip text-zinc-950 transition-colors dark:text-[#f5f2ec]">
      <ClickBurstLayer />

      {/* Full-width minimalist header */}
      <header className="glass-nav sticky top-0 z-40 w-full">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-12 xl:px-16">
          <a href="#" className="inline-flex shrink-0 items-center whitespace-nowrap">
            <BrandWordmark />
          </a>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            <a href="#how-it-works" className="nav-draft-link whitespace-nowrap text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-[#f5f2ec]">
              How it works
            </a>
            <a href="#quick-build" className="nav-draft-link whitespace-nowrap text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-[#f5f2ec]">
              Quick build
            </a>
            <a href="#studio" className="nav-draft-link whitespace-nowrap text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-[#f5f2ec]">
              Studio
            </a>
            <a href="#gallery" className="nav-draft-link whitespace-nowrap text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-[#f5f2ec]">
              Starters
            </a>
            <a href="#faq" className="nav-draft-link whitespace-nowrap text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-[#f5f2ec]">
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Warm dark mode'}
              className="flex h-9 w-9 items-center justify-center border border-zinc-950/12 bg-white/70 text-zinc-700 transition hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#1f1d1a]/80 dark:text-zinc-300 dark:hover:border-[#f5f2ec] dark:hover:text-white"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleExportDevice(window.innerWidth < 640 ? 'mobile' : 'laptop')}
              disabled={busyExport !== null}
              className="inline-flex items-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white sm:px-4"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{busyExport ? 'Rendering...' : 'Download HD'}</span>
            </button>
          </div>
        </div>
      </header>

      <NewYearTicker />

      <main>
        {/* Full-width Hero */}
        <section className="yc-grid-backdrop relative w-full overflow-x-clip px-5 pb-12 pt-8 sm:px-8 lg:px-12 xl:px-16 lg:pb-14 lg:pt-10">
          <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="enter-rise max-w-2xl min-w-0 lg:col-span-5">
              <h1 className="font-display text-4xl font-extrabold leading-[0.98] tracking-[-0.04em] text-zinc-950 dark:text-[#f5f2ec] sm:text-6xl lg:text-[4.25rem]">
                <span className="block">See the Year,</span>
                <span className="mt-1 inline-flex items-center gap-2.5 sm:gap-3.5">
                  <span>You&apos;re Building.</span>
                  <span
                    className="inline-flex h-[0.76em] w-[0.76em] shrink-0 items-center justify-center border border-zinc-950/15 bg-zinc-950 text-[#f5f2ec] shadow-sm dark:border-white/20 dark:bg-[#f5f2ec] dark:text-[#141311]"
                    aria-hidden="true"
                  >
                    <Layers className="h-[0.5em] w-[0.5em]" strokeWidth={2.2} />
                  </span>
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-lg">
                Build your 2027 vision board or tactile travel diary scrapbook in under a minute — ready for your phone, laptop, and print.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <a
                  href="#quick-build"
                  className="inline-flex items-center gap-2 whitespace-nowrap bg-zinc-950 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
                >
                  <Sparkles className="sparkle-icon-loop h-4 w-4" />
                  <span>Create Your Board</span>
                </a>
                <button
                  type="button"
                  onClick={handleStartTravelDiary}
                  className="inline-flex items-center gap-2 whitespace-nowrap border border-zinc-950/25 bg-white/90 px-5 py-3.5 text-sm font-semibold text-zinc-950 transition hover:-translate-y-0.5 hover:border-zinc-950 hover:bg-white dark:border-zinc-600 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:border-[#f5f2ec]"
                >
                  <Compass className="h-4 w-4 text-current" />
                  <span>Start Travel Diary</span>
                </button>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                <span>No sign-up needed · Exports in full HD</span>
                <button
                  type="button"
                  onClick={() => openShareModal('blur')}
                  className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 underline decoration-zinc-400 underline-offset-4 transition hover:decoration-zinc-950 dark:text-white dark:decoration-zinc-500 dark:hover:decoration-white"
                >
                  <Share2 className="share-icon-bounce h-3.5 w-3.5 text-current" />
                  <span>Share blurred teaser</span>
                </button>
              </div>

              <div className="mt-5">
                <BlurredPreviewTeaser
                  board={board}
                  onOpenBlurModal={() => openShareModal('blur')}
                />
              </div>

              {/* Board style switcher in hero */}
              <div className="enter-rise-delay-1 mt-9">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                  <span className="text-amber-600 dark:text-amber-400">Layout</span>
                  <span className="text-zinc-300 dark:text-zinc-600">·</span>
                  <span className="font-semibold normal-case tracking-normal text-zinc-900 dark:text-[#f5f2ec]">
                    {activeBoardStyle.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 border border-zinc-950/15 bg-white dark:border-zinc-700 dark:bg-[#1e1c19] sm:inline-flex">
                  {BOARD_STYLES.map((st, idx) => {
                    const active = board.boardStyle === st.id;
                    const borderClasses = [
                      idx >= 2 ? 'border-t border-zinc-950/12 dark:border-zinc-700 sm:border-t-0' : '',
                      idx % 2 === 1 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : '',
                      idx !== 0 ? 'sm:border-l sm:border-zinc-950/12 sm:dark:border-zinc-700' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setBoardStyle(st.id)}
                        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-center text-xs font-semibold transition sm:py-2 ${borderClasses} ${
                          active
                            ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                            : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#2a2723]'
                        }`}
                      >
                        <span>{st.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Surface switcher */}
              {board.boardStyle === 'pinboard' && (
                <div className="enter-rise-delay-1 mt-6">
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                    <span className="text-sky-600 dark:text-sky-400">Surface</span>
                    <span className="text-zinc-300 dark:text-zinc-600">·</span>
                    <span className="font-semibold normal-case tracking-normal text-zinc-900 dark:text-[#f5f2ec]">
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
                          className={`relative flex h-9 w-9 items-center justify-center border transition-all duration-200 ${
                            active
                              ? 'scale-110 border-zinc-950 ring-2 ring-zinc-950/25 dark:border-[#f5f2ec] dark:ring-white/25'
                              : 'border-black/15 opacity-90 hover:scale-105 hover:opacity-100 dark:border-white/20'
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
              )}

              {/* Scrapbook theme switcher */}
              {board.boardStyle === 'scrapbook' && (
                <div className="enter-rise-delay-1 mt-6">
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
                    <span className="text-teal-600 dark:text-teal-400">Scrapbook theme</span>
                    <span className="text-zinc-300 dark:text-zinc-600">·</span>
                    <span className="font-semibold normal-case tracking-normal text-zinc-900 dark:text-[#f5f2ec]">
                      {activeScrapbookTheme.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {SCRAPBOOK_THEMES.map((st) => {
                      const active = (board.scrapbookTheme || 'vintage_linen') === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setScrapbookTheme(st.id)}
                          title={st.label}
                          aria-label={`Switch scrapbook theme to ${st.label}`}
                          className={`relative flex h-9 w-9 items-center justify-center border transition-all duration-200 ${
                            active
                              ? 'scale-110 border-zinc-950 ring-2 ring-zinc-950/25 dark:border-[#f5f2ec] dark:ring-white/25'
                              : 'border-black/15 opacity-90 hover:scale-105 hover:opacity-100 dark:border-white/20'
                          }`}
                          style={{ background: st.swatchGradient }}
                        >
                          {active && (
                            <Check
                              className={`h-4 w-4 ${st.isDark ? 'text-white' : 'text-zinc-950'}`}
                              strokeWidth={2.6}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Hero Stage: Laptop display + overlapping phone */}
            <div
              className="enter-rise-delay-2 relative min-w-0 lg:col-span-7"
              onMouseEnter={() => setHeroHovered(true)}
              onMouseLeave={() => setHeroHovered(false)}
            >
              <div className="relative mx-auto w-full pb-[9%] pr-[6%] sm:pb-[6%] sm:pr-[10%]">
                <div className="hero-float-laptop w-full min-w-0">
                  <BoardCanvas
                    board={heroBoard}
                    device="laptop"
                    previewMode="lock"
                    showDemoCursor
                  />
                </div>

                <div className="hero-float-phone absolute bottom-0 right-0 z-30 w-[26%] min-w-[78px] max-w-[220px]">
                  <BoardCanvas
                    board={heroBoard}
                    device="mobile"
                    previewMode="lock"
                    showDemoCursor
                  />
                </div>
              </div>

              {!isDirty && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Featured board styles">
                    {HERO_SHOWCASES.map((slide, idx) => {
                      const active = idx === heroSlideIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={`Show ${slide.label}`}
                          onClick={() => setHeroSlideIndex(idx)}
                          className={`h-1.5 transition-all ${
                            active
                              ? 'w-6 bg-zinc-950 dark:bg-white'
                              : 'w-2 bg-zinc-950/20 hover:bg-zinc-950/45 dark:bg-white/25 dark:hover:bg-white/55'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.12em] text-zinc-700 tabular-nums dark:text-zinc-200">
                    {String(heroSlideIndex + 1).padStart(2, '0')} / {String(HERO_SHOWCASES.length).padStart(2, '0')}
                  </span>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-zinc-700 dark:text-zinc-300">
                <div className="inline-flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Laptop className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    <span className="font-mono tabular-nums">2560 × 1440</span>
                  </span>
                  <span className="text-zinc-300 dark:text-zinc-600">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span className="font-mono tabular-nums">1206 × 2622</span>
                  </span>
                </div>
                <span className="font-semibold text-zinc-900 dark:text-[#f5f2ec]">
                  {heroStyleMeta.shortLabel}
                  {heroSurfaceLabel ? ` · ${heroSurfaceLabel}` : ''}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Quick 3-Step Guide for first-time visitors */}
        <section
          id="how-it-works"
          aria-label="How ArcBoard works in 3 steps"
          className="w-full scroll-mt-16 border-t border-zinc-950/12 bg-[#fafaf8] dark:border-zinc-800 dark:bg-[#141311]"
        >
          <div className="grid w-full divide-y divide-zinc-950/10 dark:divide-zinc-800 md:grid-cols-3 md:divide-x md:divide-y-0">
            <a
              href="#quick-build"
              className="group flex flex-col justify-between gap-4 px-5 py-6 transition hover:bg-white dark:hover:bg-[#1a1816] sm:px-8 lg:px-10 xl:px-16"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-amber-700 tabular-nums dark:text-amber-400">
                    STEP 01
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-1 group-hover:text-zinc-950 dark:group-hover:text-white" />
                </div>
                <h2 className="mt-2 font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
                  Choose your canvas
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Start with a 2027 Vision Board or jump into one of 12 tactile Travel Diary themes.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-zinc-900 underline decoration-zinc-400 underline-offset-4 group-hover:decoration-zinc-950 dark:text-[#f5f2ec] dark:decoration-zinc-600 dark:group-hover:decoration-white">
                Pick goals &amp; style
              </span>
            </a>

            <a
              href="#studio"
              className="group flex flex-col justify-between gap-4 px-5 py-6 transition hover:bg-white dark:hover:bg-[#1a1816] sm:px-8 lg:px-10 xl:px-16"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-sky-700 tabular-nums dark:text-sky-400">
                    STEP 02
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-1 group-hover:text-zinc-950 dark:group-hover:text-white" />
                </div>
                <h2 className="mt-2 font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
                  Pin goals &amp; memories
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Upload photos or auto-fetch scenes, pick target dates, drag pins anywhere, and stamp past trips Reached.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-zinc-900 underline decoration-zinc-400 underline-offset-4 group-hover:decoration-zinc-950 dark:text-[#f5f2ec] dark:decoration-zinc-600 dark:group-hover:decoration-white">
                Open the studio
              </span>
            </a>

            <button
              type="button"
              onClick={() => openShareModal('blur')}
              className="group flex flex-col justify-between gap-4 px-5 py-6 text-left transition hover:bg-white dark:hover:bg-[#1a1816] sm:px-8 lg:px-10 xl:px-16"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-teal-700 tabular-nums dark:text-teal-400">
                    STEP 03
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-1 group-hover:text-zinc-950 dark:group-hover:text-white" />
                </div>
                <h2 className="mt-2 font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-[#f5f2ec]">
                  Download &amp; reveal
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Export crisp Portrait, Landscape, Print PDF, or a privacy-blurred teaser for your Dec 31 reveal.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-zinc-900 underline decoration-zinc-400 underline-offset-4 group-hover:decoration-zinc-950 dark:text-[#f5f2ec] dark:decoration-zinc-600 dark:group-hover:decoration-white">
                Preview blurred teaser
              </span>
            </button>
          </div>
        </section>

        {/* 01 / Guided 2-Step Onboarding Wizard */}
        <OnboardingWizard
          initialTheme={board.theme}
          initialBoardStyle={board.boardStyle}
          initialScrapbookTheme={board.scrapbookTheme}
          initialTitle={board.title}
          onGenerateBoard={handleOnboardingGenerate}
        />

        {/* 02 / Interactive Vision Board Studio */}
        <section id="studio" className="w-full scroll-mt-16 bg-[#f5f5f3] dark:bg-[#131210]">
          <div className="grid w-full border-b border-zinc-950/12 dark:border-zinc-800 lg:grid-cols-12">
            <div className="flex items-start justify-between border-b border-zinc-950/10 px-5 py-6 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-8 xl:px-16">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-amber-600 tabular-nums dark:text-amber-400">
                02 / STUDIO
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={past.length === 0}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  className="flex h-8 w-8 items-center justify-center border border-zinc-950/15 bg-white text-zinc-800 transition hover:bg-zinc-950 hover:text-white disabled:opacity-35 dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  aria-label="Redo"
                  title="Redo (Ctrl+Shift+Z)"
                  className="flex h-8 w-8 items-center justify-center border border-zinc-950/15 bg-white text-zinc-800 transition hover:bg-zinc-950 hover:text-white disabled:opacity-35 dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 px-5 py-6 sm:px-8 lg:col-span-9 lg:px-12 lg:py-8 xl:flex-row xl:items-end xl:px-16">
              <div>
                <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.5rem]">
                  Build once. Switch styles anytime.
                </h2>
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Fresh board every visit · warns before reload · save text pins privately with no login
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
                <button
                  type="button"
                  onClick={() => setIsSavedPinsOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Saved pins{savedPins.length > 0 ? ` (${savedPins.length})` : ''}</span>
                </button>

                <div className="inline-flex shrink-0 items-center border border-zinc-950/15 bg-white dark:border-zinc-700 dark:bg-[#1e1c19]">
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
                        idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                      } ${
                        studioView === id
                          ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-[#2a2723]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="inline-flex shrink-0 items-center border border-zinc-950/15 bg-white dark:border-zinc-700 dark:bg-[#1e1c19]">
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
                        idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                      } ${
                        previewMode === item.id
                          ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-[#2a2723]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {board.boardStyle === 'pinboard' && (
                  <button
                    type="button"
                    onClick={handleShuffleLayout}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-zinc-950/15 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#1e1c19] dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Rebalance</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Subtle returning-user bar when saved browser pins exist on a fresh visit */}
          {savedPins.length > 0 && !isDirty && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-950/12 bg-[#fafaf8] px-5 py-2.5 text-xs dark:border-zinc-800 dark:bg-[#181614] sm:px-8 lg:px-12 xl:px-16">
              <span className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Bookmark className="h-3.5 w-3.5 text-zinc-950 dark:text-[#f5f2ec]" />
                <span>
                  Welcome back — <strong>{savedPins.length} saved pins</strong> found in this browser (no login needed).
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestoreAllSavedPins}
                  className="bg-zinc-950 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-zinc-800 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
                >
                  Restore all pins
                </button>
                <button
                  type="button"
                  onClick={() => setIsSavedPinsOpen(true)}
                  className="border border-zinc-950/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  View
                </button>
              </div>
            </div>
          )}

          {/* Studio board style bar */}
          <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 border-b border-zinc-950/12 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#1a1816] sm:grid-cols-4 sm:divide-y-0">
            {BOARD_STYLES.map((st) => {
              const active = board.boardStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setBoardStyle(st.id)}
                  className={`flex items-center justify-center gap-2 px-4 py-4 text-center transition sm:px-5 sm:py-5 ${
                    active
                      ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                      : 'text-zinc-900 hover:bg-[#fafaf8] dark:text-zinc-200 dark:hover:bg-[#24211e]'
                  }`}
                >
                  <span className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                    {st.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid w-full items-start lg:grid-cols-12">
            {/* Left Canvas & Exports (sticky on desktop so preview stays visible while editing goals) */}
            <div className="min-w-0 border-b border-zinc-950/12 dark:border-zinc-800 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start lg:border-b-0 lg:border-r xl:col-span-8">
              <div className="border-b border-zinc-950/10 bg-[#ecece8] p-4 dark:border-zinc-800 dark:bg-[#22201d] sm:p-6 lg:p-7">
                {studioView === 'dual' ? (
                  <div className="grid items-end gap-5 sm:grid-cols-12">
                    <div className="min-w-0 sm:col-span-8 lg:col-span-9">
                      <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                        <Laptop className="h-3.5 w-3.5" />
                        <span>
                          Landscape
                          {board.boardStyle === 'pinboard' || board.boardStyle === 'scrapbook'
                            ? ' · drag pins or title'
                            : ' · drag tiles to reorder'}
                        </span>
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
                        onUpdateTitlePosition={handleUpdateTitlePosition}
                        onReorderGoals={handleReorderGoals}
                        onBringToFront={handleBringToFront}
                        onDeleteGoal={handleDeleteGoal}
                      />
                    </div>
                    <div className="mx-auto w-full min-w-0 max-w-[215px] sm:col-span-4 lg:col-span-3 sm:max-w-none">
                      <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Portrait</span>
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
                        onUpdateTitlePosition={handleUpdateTitlePosition}
                        onReorderGoals={handleReorderGoals}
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
                      onUpdateTitlePosition={handleUpdateTitlePosition}
                      onReorderGoals={handleReorderGoals}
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
                    onUpdateTitlePosition={handleUpdateTitlePosition}
                    onReorderGoals={handleReorderGoals}
                    onBringToFront={handleBringToFront}
                    onDeleteGoal={handleDeleteGoal}
                  />
                )}
              </div>

              {/* Ruled 4x2 surface strip (only relevant for Pinboard & Blueprint) */}
              {board.boardStyle === 'pinboard' && (
                <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 border-b border-zinc-950/10 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#1a1816] sm:grid-cols-4">
                  {THEMES.map((t) => {
                    const active = board.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex flex-col items-start gap-2 p-3.5 text-left transition ${
                          active
                            ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                            : 'bg-white text-zinc-950 hover:bg-[#fafaf8] dark:bg-[#1a1816] dark:text-zinc-200 dark:hover:bg-[#24211e]'
                        }`}
                      >
                        <div
                          className={`h-7 w-full border ${
                            active ? 'border-white/30 dark:border-black/20' : 'border-black/15 dark:border-white/15'
                          } ${t.surfaceClass}`}
                        />
                        <span className="truncate text-xs font-semibold">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Ruled 4x3 / 3x4 scrapbook theme strip */}
              {board.boardStyle === 'scrapbook' && (
                <div className="border-b border-zinc-950/10 bg-white dark:border-zinc-800 dark:bg-[#1a1816]">
                  <div className="flex items-center justify-between border-b border-zinc-950/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] dark:border-zinc-800 sm:px-6">
                    <span className="text-teal-600 dark:text-teal-300">
                      Travel Diaries &amp; Scrapbook themes · {SCRAPBOOK_THEMES.length}
                    </span>
                    <span className="font-mono text-zinc-700 dark:text-zinc-200">
                      {activeScrapbookTheme.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-y divide-zinc-950/10 dark:divide-zinc-800 sm:grid-cols-3 xl:grid-cols-4">
                    {SCRAPBOOK_THEMES.map((st) => {
                      const active = (board.scrapbookTheme || 'vintage_linen') === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setScrapbookTheme(st.id)}
                          className={`flex flex-col items-start gap-2 p-3.5 text-left transition ${
                            active
                              ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                              : 'bg-white text-zinc-950 hover:bg-[#fafaf8] dark:bg-[#1a1816] dark:text-zinc-200 dark:hover:bg-[#24211e]'
                          }`}
                        >
                          <div
                            className={`h-7 w-full border ${
                              active ? 'border-white/30 dark:border-black/20' : 'border-black/15 dark:border-white/15'
                            } ${st.surfaceClass}`}
                          />
                          <span className="flex w-full items-center justify-between gap-1 text-xs font-semibold">
                            <span className="truncate">{st.label}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Export Toolbar */}
              <div className="flex flex-col gap-2.5 bg-[#fafaf8] px-4 py-4 dark:bg-[#1a1816] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-8">
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() => handleExportDevice('mobile')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white sm:px-3.5"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>{busyExport === 'mobile' ? 'Rendering...' : 'Portrait'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportDevice('laptop')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap bg-zinc-950 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white sm:px-3.5"
                  >
                    <Laptop className="h-3.5 w-3.5" />
                    <span>{busyExport === 'laptop' ? 'Rendering...' : 'Landscape'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openShareModal('blur')}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-zinc-950 bg-white px-3 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-950 hover:text-white dark:border-[#f5f2ec] dark:bg-transparent dark:text-[#f5f2ec] dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311] sm:px-3.5"
                  >
                    <Share2 className="share-icon-bounce h-3.5 w-3.5 text-current" />
                    <span>Share blurred</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={busyExport !== null}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311] sm:px-3.5"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>{busyExport === 'pdf' ? 'Building...' : 'Print PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('ig_story')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311] sm:px-3.5"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    <span>{busyExport === 'ig_story' ? 'Rendering...' : 'IG Story'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSocial('x_post')}
                    disabled={busyExport !== null}
                    className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311] sm:px-3.5"
                  >
                    <XGlyph className="h-3 w-3" />
                    <span>{busyExport === 'x_post' ? 'Rendering...' : 'X Post'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openShareModal('x_carousel')}
                  className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap border border-zinc-950/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-900 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311] sm:w-auto"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Carousel &amp; print</span>
                </button>
              </div>
            </div>

            {/* Right Inspector Rail */}
            <aside className="min-w-0 bg-[#fafaf8] dark:bg-[#161513] lg:col-span-5 xl:col-span-4">
              <div className="space-y-3 border-b border-zinc-950/12 bg-white p-5 dark:border-zinc-800 dark:bg-[#1a1816] sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                    <Type className="h-3.5 w-3.5" />
                    <span>Board title &amp; year</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {board.titlePosition && (
                      <button
                        type="button"
                        onClick={handleResetTitlePosition}
                        title="Reset title position"
                        className="inline-flex items-center gap-1 whitespace-nowrap border border-zinc-950/15 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => commitBoard((prev) => ({ ...prev, showTitle: !prev.showTitle }))}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap border border-zinc-950/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141311] dark:text-zinc-200 dark:hover:bg-zinc-800"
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
                </div>

                <div className="flex items-end gap-3">
                  <input
                    type="text"
                    value={board.title}
                    maxLength={32}
                    onChange={(e) => {
                      setIsDirty(true);
                      setBoard((prev) => ({ ...prev, title: sanitizeBoardTitle(e.target.value) }));
                    }}
                    placeholder={board.boardStyle === 'scrapbook' ? 'e.g. Travel Diaries' : 'e.g. 2027 Goals'}
                    aria-label="Vision board title"
                    className="min-w-0 flex-1 border-b border-zinc-950/25 bg-transparent px-0 py-2 font-display text-lg font-extrabold text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-600 dark:text-[#f5f2ec] dark:focus:border-[#f5f2ec]"
                  />
                  <input
                    type="text"
                    value={board.year}
                    maxLength={8}
                    onChange={(e) => {
                      setIsDirty(true);
                      setBoard((prev) => ({ ...prev, year: e.target.value.slice(0, 8) }));
                    }}
                    placeholder="2027"
                    aria-label="Vision board year"
                    className="w-20 shrink-0 border-b border-zinc-950/25 bg-transparent px-0 py-2 text-center font-serif text-lg italic text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-600 dark:text-[#f5f2ec] dark:focus:border-[#f5f2ec]"
                  />
                </div>

                {board.boardStyle === 'pinboard' && (
                  <div className="grid grid-cols-3 border border-zinc-950/15 dark:border-zinc-700">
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
                        onClick={() => commitBoard((prev) => ({ ...prev, titleStyle: style.id }))}
                        className={`py-1.5 text-xs font-semibold transition ${
                          idx !== 0 ? 'border-l border-zinc-950/12 dark:border-zinc-700' : ''
                        } ${
                          board.titleStyle === style.id
                            ? 'bg-zinc-950 text-white dark:bg-[#f5f2ec] dark:text-[#141311]'
                            : 'bg-white text-zinc-700 hover:bg-zinc-100 dark:bg-[#141311] dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                )}

                {board.showTitle && (board.boardStyle === 'pinboard' || board.boardStyle === 'scrapbook') && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Drag the title on the canvas to move it anywhere.
                  </p>
                )}
              </div>

              <div className="p-5 sm:p-6">
                <GoalEditorPanel
                  goals={board.goals}
                  selectedGoalId={selectedGoalId}
                  onSelectGoal={setSelectedGoalId}
                  onAddGoal={handleAddGoal}
                  onUpdateGoal={handleUpdateGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onStampReached={(reached) => {
                    if (reached) showToast('Goal stamped as reached');
                  }}
                />
              </div>
            </aside>
          </div>
        </section>

        {/* 03 / Starter Templates */}
        <ShowcaseSection onUseTemplate={handleUseTemplate} />

        {/* 04 / Specs & How it works + FAQ */}
        <section id="formats" className="w-full bg-[#f5f5f3] dark:bg-[#131210]">
          <div className="grid w-full border-b border-zinc-950/12 dark:border-zinc-800 lg:grid-cols-12">
            <div className="flex items-start border-b border-zinc-950/10 px-5 py-7 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-10 xl:px-16">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-teal-600 tabular-nums dark:text-teal-400">
                04 / SPECS
              </span>
            </div>

            <div className="px-5 py-7 sm:px-8 lg:col-span-9 lg:px-12 lg:py-10 xl:px-16">
              <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.65rem]">
                Export specs.
              </h2>

              <div className="mt-8 divide-y divide-zinc-950/12 border-y border-zinc-950/12 dark:divide-zinc-800 dark:border-zinc-800">
                {[
                  {
                    index: '01',
                    title: 'Phone Lock Screen',
                    size: '1206 × 2622 px',
                    format: 'PNG',
                    note: 'Safe top clock zone, full resolution.',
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
                    title: 'Blurred Teaser',
                    size: '1080 × 1080 / 1350 / 1920',
                    format: 'PNG',
                    note: 'Paint smear, frosted glass, or pixel mosaic.',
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
                    <span className="font-display text-base font-bold text-zinc-950 dark:text-[#f5f2ec] sm:col-span-4">
                      {spec.title}
                    </span>
                    <span className="font-mono text-xs font-semibold text-zinc-800 tabular-nums dark:text-zinc-200 sm:col-span-3">
                      {spec.size}
                    </span>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 sm:col-span-1">
                      {spec.format}
                    </span>
                    <span className="text-xs text-zinc-600 dark:text-zinc-400 sm:col-span-3 sm:text-right">
                      {spec.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 05 / FAQ */}
        <section id="faq" className="w-full bg-white dark:bg-[#161513]">
          <div className="grid w-full border-b border-zinc-950/12 dark:border-zinc-800 lg:grid-cols-12">
            <div className="flex items-start border-b border-zinc-950/10 px-5 py-7 dark:border-zinc-800 sm:px-8 lg:col-span-3 lg:border-b-0 lg:border-r lg:px-12 lg:py-10 xl:px-16">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-violet-600 tabular-nums dark:text-violet-400">
                05 / FAQ
              </span>
            </div>

            <div className="px-5 py-7 sm:px-8 lg:col-span-9 lg:px-12 lg:py-10 xl:px-16">
              <h2 className="font-display text-3xl font-extrabold leading-[1.02] tracking-[-0.03em] text-zinc-950 dark:text-[#f5f2ec] sm:text-[2.4rem]">
                How it works &amp; questions.
              </h2>

              <div className="mt-8 divide-y divide-zinc-950/12 border-y border-zinc-950/12 dark:divide-zinc-800 dark:border-zinc-800">
                {FAQ_ITEMS.map((item) => (
                  <div key={item.q} className="grid gap-2 py-5 sm:grid-cols-12 sm:gap-6">
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-[#f5f2ec] sm:col-span-5">
                      {item.q}
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:col-span-7">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full border-t border-zinc-950/12 bg-white px-5 py-10 dark:border-zinc-800 dark:bg-[#141311] sm:px-8 lg:px-12 xl:px-16">
        <div className="flex flex-col items-center gap-5 text-xs text-zinc-500 dark:text-zinc-400 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="sm:justify-self-start">
            <BrandWordmark size="sm" />
          </div>
          <div className="flex flex-col items-center gap-3 text-center">
            <p>Vision board wallpapers for phone, laptop, print, and blurred reveals</p>
            <a
              href="https://www.codehype.ai/product/arcboard?utm_source=codehype_badge"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[65px] w-full max-w-[180px] items-center justify-center transition-opacity hover:opacity-90"
            >
              <img
                src="https://www.codehype.ai/badges/arcboard.svg?variant=find-us&v=20"
                alt="Featured on CodeHype"
                width={180}
                height={65}
                loading="lazy"
                decoding="async"
                className="inline-block h-auto max-h-[65px] w-full max-w-[180px] border-0"
              />
            </a>
          </div>
          <p className="whitespace-nowrap sm:justify-self-end">
            Developed &amp; Designed By:{' '}
            <a
              href="https://x.com/Ujjwal733417"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-zinc-950 underline decoration-zinc-400 underline-offset-4 transition hover:decoration-zinc-950 dark:text-white dark:decoration-zinc-500 dark:hover:decoration-white"
            >
              Ujjwal Subedi
            </a>
          </p>
        </div>
      </footer>

      {/* Floating bouncy bottom-center Open Studio button — hides cleanly before reaching section 01/02 */}
      {showFloatingStudioCta && !toast && !isShareOpen && !isSavedPinsOpen && (
        <a
          href="#studio"
          aria-label="Open Studio"
          className="float-open-studio-bounce fixed bottom-6 left-1/2 z-40 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-zinc-950/15 bg-zinc-950 px-5 py-3 text-xs font-bold text-white shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)] transition hover:bg-zinc-800 dark:border-white/20 dark:bg-[#f5f2ec] dark:text-[#141311] dark:hover:bg-white"
        >
          <span>Open Studio</span>
          <ArrowDown className="h-3.5 w-3.5" />
        </a>
      )}

      <SavedPinsDrawer
        isOpen={isSavedPinsOpen}
        savedPins={savedPins}
        currentGoalCount={board.goals.length}
        onClose={() => setIsSavedPinsOpen(false)}
        onSaveCurrentPins={handleSaveCurrentPins}
        onAddSinglePin={handleAddSavedPin}
        onRestoreAllPins={handleRestoreAllSavedPins}
        onRemoveSavedPin={handleRemoveSavedPin}
        onClearAllSavedPins={handleClearAllSavedPins}
      />

      <ShareModal
        isOpen={isShareOpen}
        initialTab={shareInitialTab}
        board={board}
        onClose={() => setIsShareOpen(false)}
        onUpdateRevealDate={(revealDate) => commitBoard((prev) => ({ ...prev, revealDate }))}
        onSaveBlurredSnapshot={(blurredSnapshot) =>
          setBoard((prev) => ({ ...prev, blurredSnapshot }))
        }
      />

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-[#f5f2ec] dark:text-[#141311]">
          {toast}
        </div>
      )}
    </div>
  );
}
