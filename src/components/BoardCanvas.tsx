import {
  Camera,
  Flashlight,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SCRAPBOOK_THEME_MAP, THEME_MAP } from '../data/presets';
import type {
  BoardState,
  DeviceTarget,
  ItemPlacement,
  PreviewMode,
  TitleCoords,
} from '../types';
import { clampPlacement, formatShortMonthYear } from '../utils/boardLogic';
import {
  computeGalleryFrameLayout,
  computeMoodWallLayout,
  computeScrapbookLayout,
  getMoodTilePalette,
  resolveTileKind,
} from '../utils/collageLayout';
import { GoalCard } from './GoalCard';

interface BoardCanvasProps {
  board: BoardState;
  device: DeviceTarget;
  previewMode?: PreviewMode;
  interactive?: boolean;
  showToolbar?: boolean;
  showDemoCursor?: boolean;
  selectedGoalId?: string | null;
  onSelectGoal?: (id: string | null) => void;
  onUpdatePlacement?: (id: string, device: DeviceTarget, next: ItemPlacement) => void;
  onUpdateTitlePosition?: (device: DeviceTarget, pos: TitleCoords) => void;
  onReorderGoals?: (fromId: string, toId: string) => void;
  onBringToFront?: (id: string, device: DeviceTarget) => void;
  onDeleteGoal?: (id: string) => void;
  className?: string;
}

const WORD_CARD_SWATCHES = ['#f5f0e6', '#ebe4d6', '#e6e9e3', '#efe5dc', '#e9e7e2'];

function clampTitleCoords(x: number, y: number): TitleCoords {
  return {
    x: Math.max(12, Math.min(88, x)),
    y: Math.max(8, Math.min(88, y)),
  };
}

export function BoardCanvas({
  board,
  device,
  previewMode = 'lock',
  interactive = false,
  showToolbar = true,
  showDemoCursor = false,
  selectedGoalId = null,
  onSelectGoal,
  onUpdatePlacement,
  onUpdateTitlePosition,
  onReorderGoals,
  onBringToFront,
  onDeleteGoal,
  className = '',
}: BoardCanvasProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  const [containerWidth, setContainerWidth] = useState(device === 'mobile' ? 292 : 640);
  const [dragState, setDragState] = useState<{
    goalId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    rectWidth: number;
    rectHeight: number;
  } | null>(null);
  const [titleDragState, setTitleDragState] = useState<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    rectWidth: number;
    rectHeight: number;
  } | null>(null);
  const [reorderState, setReorderState] = useState<{
    fromId: string;
    overId: string | null;
    startClientX: number;
    startClientY: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  const reorderRef = useRef<{
    fromId: string;
    overId: string | null;
    startClientX: number;
    startClientY: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setContainerWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const theme = THEME_MAP[board.theme];
  const boardStyle = board.boardStyle || 'pinboard';
  const sbTheme = SCRAPBOOK_THEME_MAP[board.scrapbookTheme || 'vintage_linen'];
  const isLaptop = device === 'laptop';
  const canonicalWidth = isLaptop ? 640 : 292;
  const responsiveFactor = Math.max(0.24, Math.min(1.16, containerWidth / canonicalWidth));
  const isMini = (!isLaptop && containerWidth < 165) || (isLaptop && containerWidth < 340);
  const selectedGoal = board.goals.find((g) => g.id === selectedGoalId) || null;
  const sortedGoals = [...board.goals].sort((a, b) => a[device].zIndex - b[device].zIndex);
  const displayYear = (board.year || '2027').trim().slice(0, 8);
  const titleText = board.title.trim();

  const defaultTitleCoords: TitleCoords =
    boardStyle === 'scrapbook'
      ? {
          x: 50,
          y: isLaptop ? (previewMode === 'lock' ? 23.5 : 8) : previewMode === 'lock' ? 24 : 9,
        }
      : {
          x: 50,
          y: isLaptop ? (previewMode === 'lock' ? 27.5 : 8) : previewMode === 'lock' ? 25 : 8,
        };
  const titleCoords: TitleCoords = board.titlePosition?.[device] || defaultTitleCoords;

  const handlePointerDown = (e: React.PointerEvent, goalId: string) => {
    if (!interactive || boardStyle !== 'pinboard' || !surfaceRef.current) return;
    e.stopPropagation();
    const goal = board.goals.find((g) => g.id === goalId);
    if (!goal) return;
    onSelectGoal?.(goalId);
    const rect = surfaceRef.current.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragState({
      goalId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: goal[device].x,
      origY: goal[device].y,
      rectWidth: rect.width,
      rectHeight: rect.height,
    });
  };

  const handleTitlePointerDown = (e: React.PointerEvent) => {
    if (
      !interactive ||
      !onUpdateTitlePosition ||
      (boardStyle !== 'pinboard' && boardStyle !== 'scrapbook') ||
      !surfaceRef.current
    ) {
      return;
    }
    e.stopPropagation();
    const rect = surfaceRef.current.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setTitleDragState({
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: titleCoords.x,
      origY: titleCoords.y,
      rectWidth: rect.width,
      rectHeight: rect.height,
    });
  };

  const findMosaicTargetGoalId = (clientX: number, clientY: number): string | null => {
    if (!surfaceRef.current) return null;
    const rect = surfaceRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    const tiles =
      boardStyle === 'gallery_frame'
        ? computeGalleryFrameLayout(board.goals.length, device, previewMode).tiles
        : boardStyle === 'mood_wall'
        ? computeMoodWallLayout(board.goals.length, device, previewMode).tiles
        : [];
    const hit = tiles.find(
      (t) => nx >= t.x && nx <= t.x + t.w && ny >= t.y && ny <= t.y + t.h
    );
    if (!hit) return null;
    return board.goals[hit.goalIndex]?.id || null;
  };

  const handleMosaicPointerDown = (e: React.PointerEvent, goalId: string) => {
    if (!interactive || !onReorderGoals) return;
    if (boardStyle !== 'gallery_frame' && boardStyle !== 'mood_wall') return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events may not support capture
    }
    const next = {
      fromId: goalId,
      overId: goalId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      dx: 0,
      dy: 0,
      moved: false,
    };
    reorderRef.current = next;
    setReorderState(next);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const activeReorder = reorderRef.current;
    if (activeReorder) {
      const dx = e.clientX - activeReorder.startClientX;
      const dy = e.clientY - activeReorder.startClientY;
      const moved = activeReorder.moved || Math.hypot(dx, dy) > 6;
      const overId = moved ? findMosaicTargetGoalId(e.clientX, e.clientY) : activeReorder.fromId;
      if (moved) didDragRef.current = true;
      const next = {
        ...activeReorder,
        dx: moved ? dx : 0,
        dy: moved ? dy : 0,
        moved,
        overId,
      };
      reorderRef.current = next;
      setReorderState(next);
      return;
    }
    if (titleDragState && onUpdateTitlePosition) {
      const dxPx = e.clientX - titleDragState.startClientX;
      const dyPx = e.clientY - titleDragState.startClientY;
      if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
        didDragRef.current = true;
      }
      const nextPos = clampTitleCoords(
        titleDragState.origX + (dxPx / titleDragState.rectWidth) * 100,
        titleDragState.origY + (dyPx / titleDragState.rectHeight) * 100
      );
      onUpdateTitlePosition(device, nextPos);
      return;
    }
    if (!dragState || !onUpdatePlacement) return;
    const goal = board.goals.find((g) => g.id === dragState.goalId);
    if (!goal) return;
    const dxPx = e.clientX - dragState.startClientX;
    const dyPx = e.clientY - dragState.startClientY;
    if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
      didDragRef.current = true;
    }
    const dxPct = (dxPx / dragState.rectWidth) * 100;
    const dyPct = (dyPx / dragState.rectHeight) * 100;
    const next = clampPlacement(
      {
        ...goal[device],
        x: dragState.origX + dxPct,
        y: dragState.origY + dyPct,
      },
      device
    );
    onUpdatePlacement(dragState.goalId, device, next);
  };

  const handlePointerUp = () => {
    const activeReorder = reorderRef.current;
    if (activeReorder) {
      if (activeReorder.moved && activeReorder.overId && activeReorder.overId !== activeReorder.fromId) {
        onReorderGoals?.(activeReorder.fromId, activeReorder.overId);
      } else {
        onSelectGoal?.(activeReorder.fromId);
      }
      reorderRef.current = null;
      setReorderState(null);
      if (didDragRef.current) {
        window.setTimeout(() => {
          didDragRef.current = false;
        }, 80);
      }
      return;
    }
    setDragState(null);
    setTitleDragState(null);
    if (didDragRef.current) {
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const nudgeSelected = (delta: Partial<ItemPlacement>) => {
    if (!selectedGoal || !onUpdatePlacement) return;
    const current = selectedGoal[device];
    const next = clampPlacement(
      {
        x: current.x,
        y: current.y,
        rotation: current.rotation + (delta.rotation || 0),
        scale: current.scale + (delta.scale || 0),
        zIndex: current.zIndex,
      },
      device
    );
    onUpdatePlacement(selectedGoal.id, device, next);
  };

  const isLightBackdrop =
    boardStyle === 'gallery_frame' ||
    (boardStyle === 'scrapbook' && !sbTheme.isDark) ||
    (boardStyle === 'pinboard' && !theme.isDark);

  const clockColor = isLightBackdrop
    ? 'text-zinc-900/90 drop-shadow-[0_1px_10px_rgba(255,255,255,0.75)]'
    : 'text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]';

  const phoneOuterRadius = Math.max(14, Math.round(42 * responsiveFactor));
  const phoneInnerRadius = Math.max(11, Math.round(34 * responsiveFactor));
  const phoneBezelPad = Math.max(3, Math.round(8 * responsiveFactor));
  const islandWidth = Math.max(18, Math.round(68 * responsiveFactor));
  const islandHeight = Math.max(5, Math.round(18 * responsiveFactor));
  const bottomBtnSize = Math.max(12, Math.round(28 * responsiveFactor));

  const showPinboardTitle = boardStyle === 'pinboard' && board.showTitle && Boolean(titleText);

  const renderedPinboardTitle = showPinboardTitle ? (
    <div
      onPointerDown={handleTitlePointerDown}
      data-testid={`board-title-${device}`}
      title={interactive && onUpdateTitlePosition ? 'Drag title to reposition' : undefined}
      className={`absolute z-30 flex -translate-x-1/2 -translate-y-1/2 justify-center whitespace-nowrap ${
        interactive && onUpdateTitlePosition
          ? 'cursor-pin-drag touch-none rounded-[4px] outline-dashed outline-1 outline-transparent transition-all hover:outline-amber-500/80 hover:outline-offset-4'
          : 'pointer-events-none'
      } ${titleDragState ? 'outline-dashed outline-1 outline-amber-500 outline-offset-4' : ''}`}
      style={{
        left: `${titleCoords.x}%`,
        top: `${titleCoords.y}%`,
      }}
    >
      {board.titleStyle === 'plate' ? (
        <div
          className={`inline-flex items-center gap-[0.45em] rounded-[4px] px-[0.8em] py-[0.26em] font-mono font-bold uppercase tracking-[0.16em] shadow-md whitespace-nowrap ${
            theme.isDark ? 'bg-[#f6f3ec] text-zinc-900' : 'bg-zinc-900 text-[#f6f3ec]'
          }`}
          style={{ fontSize: `${Math.max(5.5, Math.round((isLaptop ? 11 : 10) * responsiveFactor))}px` }}
        >
          <span className="h-[0.4em] w-[0.4em] rounded-full bg-[#c89b3c]" />
          <span>{titleText}</span>
          <span className="h-[0.4em] w-[0.4em] rounded-full bg-[#c89b3c]" />
        </div>
      ) : board.titleStyle === 'bold' ? (
        <span
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${
            theme.isDark
              ? 'text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
              : 'text-zinc-900/90'
          }`}
          style={{ fontSize: `${Math.max(7.5, Math.round((isLaptop ? 19 : 15) * responsiveFactor))}px` }}
        >
          {titleText}
        </span>
      ) : (
        <span
          className={`font-mono font-semibold uppercase tracking-[0.28em] whitespace-nowrap ${
            theme.isDark ? 'text-white/85' : 'text-zinc-900/75'
          }`}
          style={{ fontSize: `${Math.max(5.5, Math.round((isLaptop ? 11 : 9.5) * responsiveFactor))}px` }}
        >
          {titleText}
        </span>
      )}
    </div>
  ) : null;

  const renderGalleryFrameContent = () => {
    const { frame, centerpiece, tiles } = computeGalleryFrameLayout(
      board.goals.length,
      device,
      previewMode
    );
    const frameThick = Math.max(4, Math.round((isLaptop ? 12 : 9) * responsiveFactor));
    const innerBg = '#141210';

    return (
      <>
        {/* Matte black museum frame */}
        <div
          className="absolute z-10 overflow-hidden shadow-[0_18px_42px_-12px_rgba(0,0,0,0.48)]"
          style={{
            left: `${frame.x * 100}%`,
            top: `${frame.y * 100}%`,
            width: `${frame.w * 100}%`,
            height: `${frame.h * 100}%`,
            backgroundColor: innerBg,
            border: `${frameThick}px solid #141210`,
            boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.08), 0 ${Math.round(14 * responsiveFactor)}px ${Math.round(30 * responsiveFactor)}px rgba(0,0,0,0.34)`,
          }}
        />

        {/* Collage tiles inside frame */}
        {tiles.map((tile) => {
          const goal = board.goals[tile.goalIndex];
          if (!goal) return null;
          const kind = resolveTileKind(goal, tile.goalIndex);
          const isSelected = interactive && selectedGoalId === goal.id;
          const isDraggingThis = reorderState?.fromId === goal.id && reorderState.moved;
          const isDropTarget =
            reorderState?.moved &&
            reorderState.overId === goal.id &&
            reorderState.fromId !== goal.id;
          const swatch = WORD_CARD_SWATCHES[tile.goalIndex % WORD_CARD_SWATCHES.length];
          return (
            <button
              key={goal.id}
              type="button"
              disabled={!interactive}
              onPointerDown={(e) => handleMosaicPointerDown(e, goal.id)}
              onClick={(e) => {
                e.stopPropagation();
                if (didDragRef.current || onReorderGoals) return;
                onSelectGoal?.(goal.id);
              }}
              data-testid={`canvas-card-${device}-${goal.id}`}
              style={{
                left: `${tile.x * 100}%`,
                top: `${tile.y * 100}%`,
                width: `${tile.w * 100}%`,
                height: `${tile.h * 100}%`,
                zIndex: isDraggingThis ? 35 : isDropTarget ? 28 : isSelected ? 25 : 12,
                backgroundColor: kind === 'photo' && goal.imageUrl ? '#181512' : swatch,
                transform: isDraggingThis
                  ? `translate(${reorderState.dx}px, ${reorderState.dy}px) scale(1.04)`
                  : isDropTarget
                  ? 'scale(0.95)'
                  : undefined,
                opacity: isDraggingThis ? 0.92 : undefined,
                boxShadow: isDraggingThis ? '0 14px 28px rgba(0,0,0,0.45)' : undefined,
              }}
              className={`pin-drop-enter absolute overflow-hidden p-0 text-left ${
                isDraggingThis ? 'transition-none' : 'transition'
              } ${
                isDropTarget
                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#141210]'
                  : isSelected
                  ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#141210]'
                  : ''
              } ${
                interactive
                  ? onReorderGoals
                    ? 'cursor-pin-drag touch-none'
                    : 'cursor-pointer'
                  : 'pointer-events-none'
              }`}
            >
              {kind === 'photo' && goal.imageUrl ? (
                <>
                  <img
                    src={goal.imageUrl}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover"
                    style={{ filter: 'sepia(0.1) saturate(0.95) contrast(1.03)' }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <span
                    className="absolute bottom-[6%] left-[7%] right-[7%] truncate font-serif italic text-white/95"
                    style={{
                      fontSize: `${Math.max(5, Math.round((board.goals.length > 12 ? 9 : 11) * responsiveFactor))}px`,
                    }}
                  >
                    {goal.title}
                  </span>
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-[#231f1b]">
                  <span
                    className={`font-serif italic leading-tight ${
                      kind === 'quote' ? 'line-clamp-3' : 'line-clamp-2'
                    }`}
                    style={{
                      fontSize: `${Math.max(
                        5,
                        Math.round(
                          (kind === 'quote'
                            ? board.goals.length > 12
                              ? 7
                              : 9
                            : board.goals.length > 12
                            ? 9
                            : 14) * responsiveFactor
                        )
                      )}px`,
                    }}
                  >
                    {goal.title}
                  </span>
                  {goal.subtitle && kind === 'quote' && board.goals.length <= 12 && (
                    <span
                      className="mt-[4%] line-clamp-2 text-[#6b6258]"
                      style={{ fontSize: `${Math.max(4, Math.round(6.5 * responsiveFactor))}px` }}
                    >
                      {goal.subtitle}
                    </span>
                  )}
                </div>
              )}
              {goal.reached && (
                <span
                  className="goal-reached-stamp absolute right-[6%] top-[6%] rounded-[2px] border border-emerald-800 bg-[#faf8f2]/92 px-1 py-[1px] font-mono font-bold uppercase tracking-wider text-emerald-900"
                  style={{
                    fontSize: `${Math.max(3.5, Math.round(5.5 * responsiveFactor))}px`,
                    transform: 'rotate(-7deg)',
                  }}
                >
                  Reached
                </span>
              )}
            </button>
          );
        })}

        {/* Central cream italic serif year card */}
        <div
          className="pointer-events-none absolute z-20 flex flex-col items-center justify-center bg-[#f6f1e6] px-[4%] text-center text-[#1d1a16] shadow-[0_6px_18px_rgba(0,0,0,0.3)]"
          style={{
            left: `${centerpiece.x * 100}%`,
            top: `${centerpiece.y * 100}%`,
            width: `${centerpiece.w * 100}%`,
            height: `${centerpiece.h * 100}%`,
          }}
        >
          <span
            className="font-serif italic leading-none tracking-tight"
            style={{
              fontSize: `${Math.max(12, Math.round((isLaptop ? 42 : 26) * responsiveFactor))}px`,
            }}
          >
            {displayYear}
          </span>
          {board.showTitle && titleText && (
            <span
              className="mt-[6%] max-w-full truncate font-mono font-semibold uppercase tracking-[0.18em] text-[#5e554a]"
              style={{
                fontSize: `${Math.max(4, Math.round((isLaptop ? 8.5 : 6.5) * responsiveFactor))}px`,
              }}
            >
              {titleText}
            </span>
          )}
        </div>
      </>
    );
  };

  const renderMoodWallContent = () => {
    const { tiles } = computeMoodWallLayout(board.goals.length, device, previewMode);
    const total = board.goals.length;
    return (
      <>
        {tiles.map((tile) => {
          const goal = board.goals[tile.goalIndex];
          if (!goal) return null;
          const kind = resolveTileKind(goal, tile.goalIndex);
          const palette = getMoodTilePalette(tile.goalIndex);
          const isSelected = interactive && selectedGoalId === goal.id;
          const isDraggingThis = reorderState?.fromId === goal.id && reorderState.moved;
          const isDropTarget =
            reorderState?.moved &&
            reorderState.overId === goal.id &&
            reorderState.fromId !== goal.id;
          return (
            <button
              key={goal.id}
              type="button"
              disabled={!interactive}
              onPointerDown={(e) => handleMosaicPointerDown(e, goal.id)}
              onClick={(e) => {
                e.stopPropagation();
                if (didDragRef.current || onReorderGoals) return;
                onSelectGoal?.(goal.id);
              }}
              data-testid={`canvas-card-${device}-${goal.id}`}
              style={{
                left: `${tile.x * 100}%`,
                top: `${tile.y * 100}%`,
                width: `${tile.w * 100}%`,
                height: `${tile.h * 100}%`,
                zIndex: isDraggingThis ? 35 : isDropTarget ? 28 : isSelected ? 25 : 10,
                backgroundColor: palette.bg,
                color: palette.ink,
                transform: isDraggingThis
                  ? `translate(${reorderState.dx}px, ${reorderState.dy}px) scale(1.04)`
                  : isDropTarget
                  ? 'scale(0.95)'
                  : undefined,
                opacity: isDraggingThis ? 0.92 : undefined,
                boxShadow: isDraggingThis ? '0 14px 28px rgba(0,0,0,0.45)' : undefined,
              }}
              className={`pin-drop-enter absolute overflow-hidden p-0 text-left ${
                isDraggingThis ? 'transition-none' : 'transition'
              } ${
                isDropTarget
                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#121110]'
                  : isSelected
                  ? 'ring-2 ring-amber-400'
                  : ''
              } ${
                interactive
                  ? onReorderGoals
                    ? 'cursor-pin-drag touch-none'
                    : 'cursor-pointer'
                  : 'pointer-events-none'
              }`}
            >
              {kind === 'photo' && goal.imageUrl ? (
                <>
                  <img
                    src={goal.imageUrl}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                  <span
                    className="absolute bottom-[7%] left-[7%] right-[7%] truncate font-display font-bold tracking-tight text-white"
                    style={{
                      fontSize: `${Math.max(5.5, Math.round((total > 12 ? 9 : 13) * responsiveFactor))}px`,
                    }}
                  >
                    {goal.title}
                  </span>
                </>
              ) : kind === 'word' ? (
                <div className="flex h-full w-full items-center justify-center p-[8%] text-center">
                  <span
                    className="font-display font-extrabold uppercase leading-[0.95] tracking-[-0.04em] break-words"
                    style={{
                      fontSize: `${Math.max(
                        6.5,
                        Math.round((total > 12 ? 12 : total > 8 ? 16 : 22) * responsiveFactor)
                      )}px`,
                    }}
                  >
                    {goal.title}
                  </span>
                </div>
              ) : (
                <div className="flex h-full w-full flex-col justify-between p-2.5 text-left">
                  <span
                    className="font-serif italic leading-[1.2] line-clamp-4"
                    style={{
                      fontSize: `${Math.max(
                        5,
                        Math.round((total > 12 ? 8 : 11.5) * responsiveFactor)
                      )}px`,
                    }}
                  >
                    &ldquo;{goal.title}&rdquo;
                  </span>
                  {goal.subtitle && (
                    <span
                      className="truncate font-mono uppercase tracking-[0.14em]"
                      style={{
                        color: palette.muted,
                        fontSize: `${Math.max(4, Math.round(6.5 * responsiveFactor))}px`,
                      }}
                    >
                      {goal.subtitle}
                    </span>
                  )}
                </div>
              )}

              {goal.reached && (
                <span
                  className="goal-reached-stamp absolute right-[6%] top-[6%] rounded-[2px] border border-emerald-800 bg-white/92 px-1 py-[1px] font-mono font-bold uppercase tracking-wider text-emerald-900"
                  style={{
                    fontSize: `${Math.max(3.5, Math.round(5.5 * responsiveFactor))}px`,
                    transform: 'rotate(-6deg)',
                  }}
                >
                  Reached
                </span>
              )}
            </button>
          );
        })}
      </>
    );
  };

  const renderScrapbookContent = () => {
    const { tiles } = computeScrapbookLayout(board.goals.length, device, previewMode);
    const titleLabel = (board.showTitle && titleText ? titleText : `My ${displayYear}`).slice(0, 26);
    const cutWords = titleLabel.split(/\s+/).filter(Boolean);
    const isFilm = sbTheme.id === 'film_contact';
    const isAirMail = sbTheme.id === 'air_mail';
    const isZine = sbTheme.id === 'midnight_zine';
    const isPassport = sbTheme.id === 'passport_navy' || sbTheme.id === 'night_train';
    const isTokyo = sbTheme.id === 'tokyo_transit';
    const isMed = sbTheme.id === 'mediterranean_tile';
    const isDesert = sbTheme.id === 'desert_postcard';
    const isNordic = sbTheme.id === 'nordic_journal';

    return (
      <>
        {/* Subtle decorative film sprocket edge strips for Film Contact */}
        {isFilm && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[1.6%] z-0 flex flex-col justify-around py-[4%]"
            >
              {Array.from({ length: isLaptop ? 8 : 11 }).map((_, idx) => (
                <span
                  key={idx}
                  className="block rounded-[1px] border border-white/15 bg-black/55"
                  style={{
                    width: `${Math.max(4, Math.round(9 * responsiveFactor))}px`,
                    height: `${Math.max(5, Math.round(12 * responsiveFactor))}px`,
                  }}
                />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-[1.6%] z-0 flex flex-col justify-around py-[4%]"
            >
              {Array.from({ length: isLaptop ? 8 : 11 }).map((_, idx) => (
                <span
                  key={idx}
                  className="block rounded-[1px] border border-white/15 bg-black/55"
                  style={{
                    width: `${Math.max(4, Math.round(9 * responsiveFactor))}px`,
                    height: `${Math.max(5, Math.round(12 * responsiveFactor))}px`,
                  }}
                />
              ))}
            </div>
          </>
        )}

        {/* Air Mail bottom edge stripe accent */}
        {isAirMail && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[8px]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(185,58,50,0.22) 0px, rgba(185,58,50,0.22) 8px, transparent 8px, transparent 16px, rgba(36,74,122,0.22) 16px, rgba(36,74,122,0.22) 24px, transparent 24px, transparent 32px)',
            }}
          />
        )}

        {/* Embossed gold double-hairline frame for Passport Navy & Night Train */}
        {isPassport && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[2.6%] z-0 rounded-[4px] border"
              style={{ borderColor: 'rgba(217, 164, 65, 0.38)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3.8%] z-0 rounded-[2px] border border-dashed"
              style={{ borderColor: 'rgba(217, 164, 65, 0.24)' }}
            />
          </>
        )}

        {/* Minimal vermilion transit rule lines for Tokyo Transit */}
        {isTokyo && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[4%] top-[2.8%] z-0 border-t-2"
              style={{ borderColor: 'rgba(185, 28, 28, 0.38)' }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[4%] bottom-[2.8%] z-0 border-b border-dashed"
              style={{ borderColor: 'rgba(185, 28, 28, 0.42)' }}
            />
          </>
        )}

        {/* Aegean cobalt inset frame for Mediterranean */}
        {isMed && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2.8%] z-0 border"
            style={{ borderColor: 'rgba(29, 78, 137, 0.34)' }}
          />
        )}

        {/* Vintage postcard dashed edge rule for Desert Postcard */}
        {isDesert && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[3.2%] z-0 border border-dashed"
            style={{ borderColor: 'rgba(154, 52, 18, 0.32)' }}
          />
        )}

        {/* Minimal slate hairline frame for Nordic Journal */}
        {isNordic && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[3%] z-0 border"
            style={{ borderColor: 'rgba(51, 65, 85, 0.22)' }}
          />
        )}

        {/* Cut-paper mixed-font scrapbook banner (draggable!) */}
        <div
          onPointerDown={handleTitlePointerDown}
          data-testid={`board-title-${device}`}
          title={interactive && onUpdateTitlePosition ? 'Drag title to reposition' : undefined}
          className={`absolute z-30 flex max-w-[88%] -translate-x-1/2 -translate-y-1/2 flex-wrap items-center justify-center gap-[0.35em] ${
            interactive && onUpdateTitlePosition
              ? 'cursor-pin-drag touch-none rounded-[4px] outline-dashed outline-1 outline-transparent transition-all hover:outline-amber-500/80 hover:outline-offset-4'
              : 'pointer-events-none'
          } ${titleDragState ? 'outline-dashed outline-1 outline-amber-500 outline-offset-4' : ''}`}
          style={{
            left: `${titleCoords.x}%`,
            top: `${titleCoords.y}%`,
          }}
        >
          {cutWords.map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              className={`inline-block px-[0.45em] py-[0.14em] shadow-sm ${
                idx % 2 === 0
                  ? 'font-display font-extrabold uppercase tracking-tight'
                  : 'font-serif italic border border-black/15'
              }`}
              style={{
                backgroundColor: idx % 2 === 0 ? sbTheme.bannerEvenBg : sbTheme.bannerOddBg,
                color: idx % 2 === 0 ? sbTheme.bannerEvenInk : sbTheme.bannerOddInk,
                fontSize: `${Math.max(6.5, Math.round((isLaptop ? 16 : 12.5) * responsiveFactor))}px`,
                transform: `rotate(${idx % 2 === 0 ? -2 : 2}deg)`,
              }}
            >
              {word}
            </span>
          ))}
        </div>

        {/* Torn-paper prints, polaroids, and masking tape */}
        {tiles.map((tile) => {
          const goal = board.goals[tile.goalIndex];
          if (!goal) return null;
          const kind = resolveTileKind(goal, tile.goalIndex);
          const isSelected = interactive && selectedGoalId === goal.id;
          const cardBg = sbTheme.cardBgPalette[tile.goalIndex % sbTheme.cardBgPalette.length];
          const isTorn = tile.goalIndex % 3 === 1;
          return (
            <button
              key={goal.id}
              type="button"
              disabled={!interactive}
              onClick={(e) => {
                e.stopPropagation();
                onSelectGoal?.(goal.id);
              }}
              data-testid={`canvas-card-${device}-${goal.id}`}
              style={{
                left: `${tile.x * 100}%`,
                top: `${tile.y * 100}%`,
                width: `${tile.w * 100}%`,
                height: `${tile.h * 100}%`,
                zIndex: isSelected ? 28 : tile.zIndex,
                transform: `rotate(${tile.rotation}deg)`,
                backgroundColor: cardBg,
                border: isZine ? '1px solid rgba(17,16,15,0.22)' : undefined,
              }}
              className={`pin-drop-enter absolute overflow-visible p-[1.4%] text-left shadow-[0_8px_20px_-8px_rgba(20,16,12,0.38)] transition ${
                isSelected ? 'ring-2 ring-amber-500' : ''
              } ${interactive ? 'cursor-pointer' : 'pointer-events-none'}`}
            >
              {/* Washi masking tape strip at top center */}
              <span
                aria-hidden="true"
                className="washi-tape pointer-events-none absolute -top-[7%] left-1/2 z-20 -translate-x-1/2"
                style={{
                  width: '36%',
                  height: `${Math.max(4, Math.round(9 * responsiveFactor))}px`,
                  background: sbTheme.tapeBg,
                  border: `1px solid ${sbTheme.tapeBorder}`,
                  transform: `translateX(-50%) rotate(${tile.goalIndex % 2 === 0 ? -4 : 5}deg)`,
                }}
              />

              <div
                className={`flex h-full w-full flex-col overflow-hidden ${isTorn ? 'torn-edge' : ''}`}
                style={{ backgroundColor: cardBg }}
              >
                {kind === 'photo' && goal.imageUrl ? (
                  <>
                    <div className="min-h-0 flex-1 overflow-hidden bg-black/10">
                      <img
                        src={goal.imageUrl}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover"
                        style={
                          isFilm
                            ? { filter: 'grayscale(0.28) contrast(1.08)' }
                            : isZine
                            ? { filter: 'grayscale(0.65) contrast(1.16)' }
                            : isAirMail
                            ? { filter: 'sepia(0.12) saturate(0.92)' }
                            : undefined
                        }
                      />
                    </div>
                    <div className="shrink-0 px-2 py-1 text-center" style={{ color: sbTheme.cardInk }}>
                      <div
                        className="truncate font-bold leading-none"
                        style={{
                          fontFamily: 'var(--font-hand)',
                          fontSize: `${Math.max(6, Math.round((board.goals.length > 12 ? 9 : 13) * responsiveFactor))}px`,
                        }}
                      >
                        {goal.title}
                      </div>
                      {goal.date && board.goals.length <= 12 && (
                        <div
                          className="mt-0.5 truncate font-mono uppercase tracking-[0.12em]"
                          style={{
                            color: sbTheme.cardMuted,
                            fontSize: `${Math.max(3.5, Math.round(5.8 * responsiveFactor))}px`,
                          }}
                        >
                          {formatShortMonthYear(goal.date)}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div
                    className="flex h-full w-full flex-col items-center justify-center px-2.5 py-1.5 text-center"
                    style={{ color: sbTheme.cardInk }}
                  >
                    <span
                      className="font-bold leading-[1.08] line-clamp-2"
                      style={{
                        fontFamily: 'var(--font-hand)',
                        fontSize: `${Math.max(6.5, Math.round((board.goals.length > 12 ? 10 : 15) * responsiveFactor))}px`,
                      }}
                    >
                      {goal.title}
                    </span>
                    {goal.subtitle && board.goals.length <= 12 && (
                      <span
                        className="mt-0.5 line-clamp-1 font-mono uppercase tracking-wider"
                        style={{
                          color: sbTheme.cardMuted,
                          fontSize: `${Math.max(3.5, Math.round(5.8 * responsiveFactor))}px`,
                        }}
                      >
                        {goal.subtitle}
                      </span>
                    )}
                    {goal.date && board.goals.length <= 12 && (
                      <span
                        className="mt-1 font-mono font-semibold uppercase tracking-[0.12em]"
                        style={{
                          color: sbTheme.cardMuted,
                          fontSize: `${Math.max(3.5, Math.round(5.4 * responsiveFactor))}px`,
                        }}
                      >
                        {formatShortMonthYear(goal.date)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {goal.reached && (
                <span
                  className="goal-reached-stamp absolute -right-[4%] top-[5%] z-30 rounded-[2px] border-[1.5px] bg-[#faf8f2]/95 px-[5px] py-[2px] font-mono font-extrabold uppercase tracking-[0.14em] shadow-sm"
                  style={{
                    borderColor: sbTheme.stampInk,
                    color: sbTheme.stampInk,
                    fontSize: `${Math.max(4, Math.round(6.5 * responsiveFactor))}px`,
                    transform: 'rotate(-9deg)',
                  }}
                >
                  Reached
                </span>
              )}
            </button>
          );
        })}
      </>
    );
  };

  const surfaceClass =
    boardStyle === 'gallery_frame'
      ? 'gallery-wall-bg'
      : boardStyle === 'scrapbook'
      ? sbTheme.surfaceClass
      : boardStyle === 'mood_wall'
      ? 'bg-[#121110]'
      : theme.surfaceClass;

  const wallpaperSurface = (
    <div
      ref={surfaceRef}
      data-testid={`board-surface-${device}`}
      onClick={() => {
        if (!interactive || didDragRef.current) return;
        onSelectGoal?.(null);
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        borderRadius: isLaptop ? `${Math.max(4, Math.round(10 * responsiveFactor))}px` : `${phoneInnerRadius}px`,
      }}
      className={`relative w-full overflow-hidden select-none ${surfaceClass} ${
        isLaptop ? 'aspect-[16/10]' : 'aspect-[9/19.5]'
      }`}
    >
      {/* Subtle architectural cutting-mat ruled border frame on grid themes in Pinboard mode */}
      {boardStyle === 'pinboard' && theme.isGrid && (
        <div
          className="pointer-events-none absolute inset-[3.2%] z-0 rounded-[2px]"
          style={{
            border: `1.5px solid ${theme.frameAccent}`,
          }}
        />
      )}

      {/* Subtle overhead ambient depth */}
      {boardStyle === 'pinboard' && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.12),transparent_62%),radial-gradient(ellipse_at_center,transparent_52%,rgba(0,0,0,0.18)_100%)]" />
      )}

      {/* Safe export padding guide visible only while dragging */}
      {(dragState || titleDragState) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 border border-dashed"
          style={{
            left: isLaptop ? '5%' : '6%',
            right: isLaptop ? '5%' : '6%',
            top: isLaptop ? '5%' : '4.5%',
            bottom: isLaptop ? '6%' : '5.5%',
            borderColor: isLightBackdrop ? 'rgba(24,24,27,0.28)' : 'rgba(255,255,255,0.34)',
          }}
        />
      )}

      {/* iPhone Lock Screen chrome */}
      {previewMode === 'lock' && !isLaptop && (
        <div className="pointer-events-none relative z-30 flex flex-col items-center pt-[4.5%]">
          <div className={`flex w-full items-center justify-between px-[8%] ${clockColor}`}>
            {!isMini ? (
              <span
                className="font-mono font-semibold tabular-nums"
                style={{ fontSize: `${Math.max(6, Math.round(9 * responsiveFactor))}px` }}
              >
                9:41
              </span>
            ) : (
              <span className="w-2" />
            )}
            <div
              className="rounded-full bg-zinc-950"
              style={{ width: `${islandWidth}px`, height: `${islandHeight}px` }}
            />
            {!isMini ? (
              <Wifi
                style={{
                  width: `${Math.max(8, Math.round(12 * responsiveFactor))}px`,
                  height: `${Math.max(8, Math.round(12 * responsiveFactor))}px`,
                }}
                strokeWidth={2.2}
              />
            ) : (
              <span className="w-2" />
            )}
          </div>
          <div className={`mt-[4.5%] text-center ${clockColor}`}>
            {!isMini && (
              <div
                className="font-medium tracking-tight opacity-90 whitespace-nowrap"
                style={{ fontSize: `${Math.max(6, Math.round(10.5 * responsiveFactor))}px` }}
              >
                Wednesday, December 30
              </div>
            )}
            <div
              className="font-display font-bold leading-[0.95] tracking-tight tabular-nums"
              style={{ fontSize: `${Math.max(14, Math.round(50 * responsiveFactor))}px` }}
            >
              9:41
            </div>
          </div>
        </div>
      )}

      {/* Laptop display top center camera notch */}
      {isLaptop && (
        <div
          className="pointer-events-none absolute left-1/2 top-0 z-30 flex -translate-x-1/2 items-center justify-center rounded-b-[6px] bg-black shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
          style={{
            width: '13.5%',
            height: `${Math.max(8, Math.round(16 * responsiveFactor))}px`,
          }}
        >
          <span
            className="rounded-full bg-zinc-800/90 ring-1 ring-zinc-700/70"
            style={{
              width: `${Math.max(3, Math.round(5.5 * responsiveFactor))}px`,
              height: `${Math.max(3, Math.round(5.5 * responsiveFactor))}px`,
            }}
          />
        </div>
      )}

      {/* Laptop Lock Screen chrome */}
      {previewMode === 'lock' && isLaptop && (
        <div className="pointer-events-none absolute inset-x-0 top-[5.5%] z-30 text-center">
          {!isMini && (
            <div
              className={`font-medium tracking-tight opacity-85 whitespace-nowrap ${clockColor}`}
              style={{ fontSize: `${Math.max(5.5, Math.round(11 * responsiveFactor))}px` }}
            >
              Wednesday, December 30
            </div>
          )}
          <div
            className={`font-display font-bold leading-[0.95] tracking-tight tabular-nums ${clockColor}`}
            style={{ fontSize: `${Math.max(13, Math.round(48 * responsiveFactor))}px` }}
          >
            9:41
          </div>
        </div>
      )}

      {renderedPinboardTitle}

      {/* Home screen icon grid preview */}
      {previewMode === 'home' && !isLaptop && (
        <div className="pointer-events-none relative z-30 grid grid-cols-4 gap-[10%] px-[10%] pt-[12%] opacity-40">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className={`aspect-square rounded-lg border backdrop-blur-sm ${
                isLightBackdrop
                  ? 'border-zinc-900/20 bg-white/55'
                  : 'border-white/40 bg-white/25'
              }`}
            />
          ))}
        </div>
      )}

      {/* Style-specific board layouts */}
      {boardStyle === 'gallery_frame' && renderGalleryFrameContent()}
      {boardStyle === 'mood_wall' && renderMoodWallContent()}
      {boardStyle === 'scrapbook' && renderScrapbookContent()}

      {boardStyle === 'pinboard' &&
        sortedGoals.map((goal, idx) => {
          const pos = goal[device];
          const isSelected = interactive && selectedGoalId === goal.id;
          const isHeroDraggedCard =
            showDemoCursor &&
            !interactive &&
            ((isLaptop && idx === 1) || (!isLaptop && idx === 0));
          return (
            <div
              key={goal.id}
              data-testid={`canvas-card-${device}-${goal.id}`}
              onPointerDown={(e) => handlePointerDown(e, goal.id)}
              style={{
                position: 'absolute',
                left: isHeroDraggedCard ? undefined : `${pos.x}%`,
                top: isHeroDraggedCard ? undefined : `${pos.y}%`,
                zIndex: isSelected ? 40 : isHeroDraggedCard ? undefined : pos.zIndex,
                transform: `translate(-50%, -50%) rotate(${pos.rotation}deg) scale(${(
                  pos.scale * responsiveFactor
                ).toFixed(3)})`,
              }}
              className={`pin-drop-enter ${
                interactive ? 'cursor-pin-drag touch-none' : 'pointer-events-none'
              } ${
                isHeroDraggedCard
                  ? isLaptop
                    ? 'hero-drag-card-laptop'
                    : 'hero-drag-card-phone'
                  : ''
              }`}
            >
              <GoalCard goal={goal} isSelected={isSelected} compact={isLaptop} />
            </div>
          );
        })}

      {/* iPhone bottom lock controls */}
      {previewMode === 'lock' && !isLaptop && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[5.5%] z-30 flex items-center justify-between px-[9%]">
          {!isMini ? (
            <div
              className="flex items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md"
              style={{ width: `${bottomBtnSize}px`, height: `${bottomBtnSize}px` }}
            >
              <Flashlight
                style={{
                  width: `${Math.max(7, Math.round(13 * responsiveFactor))}px`,
                  height: `${Math.max(7, Math.round(13 * responsiveFactor))}px`,
                }}
                strokeWidth={2}
              />
            </div>
          ) : (
            <span />
          )}
          <div
            className={`rounded-full ${isLightBackdrop ? 'bg-zinc-900/55' : 'bg-white/75'}`}
            style={{
              width: `${Math.max(18, Math.round(64 * responsiveFactor))}px`,
              height: `${Math.max(2, Math.round(4 * responsiveFactor))}px`,
            }}
          />
          {!isMini ? (
            <div
              className="flex items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md"
              style={{ width: `${bottomBtnSize}px`, height: `${bottomBtnSize}px` }}
            >
              <Camera
                style={{
                  width: `${Math.max(7, Math.round(13 * responsiveFactor))}px`,
                  height: `${Math.max(7, Math.round(13 * responsiveFactor))}px`,
                }}
                strokeWidth={2}
              />
            </div>
          ) : (
            <span />
          )}
        </div>
      )}

      {/* Live animated drag-and-drop cursor demonstration inside hero screens */}
      {showDemoCursor && boardStyle === 'pinboard' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-30 ${
            isLaptop ? 'cursor-drag-laptop' : 'cursor-drag-phone'
          }`}
        >
          <span
            className={`absolute left-0 top-0 rounded-full border border-zinc-950/70 bg-white/35 ${
              isLaptop ? 'cursor-ripple-laptop' : 'cursor-ripple-phone'
            }`}
            style={{
              width: `${Math.max(16, Math.round(32 * responsiveFactor))}px`,
              height: `${Math.max(16, Math.round(32 * responsiveFactor))}px`,
            }}
          />
          <svg
            viewBox="0 0 24 24"
            className="relative -ml-1 -mt-1 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
            style={{
              width: `${Math.max(12, Math.round((isLaptop ? 23 : 19) * responsiveFactor))}px`,
              height: `${Math.max(12, Math.round((isLaptop ? 23 : 19) * responsiveFactor))}px`,
            }}
          >
            <path
              d="M4.5 3.5L20 11.2L12.6 13.4L10.2 20.5L4.5 3.5Z"
              fill="#0a0a0b"
              stroke="#ffffff"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </div>
  );

  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      {isLaptop ? (
        <div
          className="relative w-full bg-[#09090b] shadow-[0_32px_68px_-22px_rgba(0,0,0,0.52)] ring-[1.5px] ring-zinc-400/55"
          style={{
            borderRadius: `${Math.max(10, Math.round(20 * responsiveFactor))}px`,
            paddingTop: `${Math.max(3, Math.round(7 * responsiveFactor))}px`,
            paddingLeft: `${Math.max(3, Math.round(7 * responsiveFactor))}px`,
            paddingRight: `${Math.max(3, Math.round(7 * responsiveFactor))}px`,
            paddingBottom: `${Math.max(6, Math.round(13 * responsiveFactor))}px`,
          }}
        >
          {wallpaperSurface}
        </div>
      ) : (
        <div
          className="relative w-full bg-gradient-to-b from-zinc-800 via-zinc-900 to-black shadow-[0_30px_64px_-20px_rgba(0,0,0,0.58)] ring-1 ring-white/25"
          style={{
            borderRadius: `${phoneOuterRadius}px`,
            padding: `${phoneBezelPad}px`,
          }}
        >
          {wallpaperSurface}
        </div>
      )}

      {interactive && showToolbar && selectedGoal && boardStyle === 'pinboard' && (
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-1 border border-zinc-950/15 bg-white px-2.5 py-1.5 dark:border-zinc-700/70 dark:bg-[#1f1d1a]"
          role="toolbar"
          aria-label="Pin transform controls"
        >
          <button
            type="button"
            onClick={() => nudgeSelected({ scale: -0.08 })}
            className="cursor-pin-resize flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Shrink"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => nudgeSelected({ scale: 0.08 })}
            className="cursor-pin-resize flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Enlarge"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <span className="mx-0.5 h-4 w-px bg-zinc-900/10 dark:bg-white/10" />
          <button
            type="button"
            onClick={() => nudgeSelected({ rotation: -3 })}
            className="cursor-pin-rotate flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Rotate left"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => nudgeSelected({ rotation: 3 })}
            className="cursor-pin-rotate flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Rotate right"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <span className="mx-0.5 h-4 w-px bg-zinc-900/10 dark:bg-white/10" />
          <button
            type="button"
            onClick={() => onBringToFront?.(selectedGoal.id, device)}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Bring to front"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Front</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteGoal?.(selectedGoal.id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
            title="Remove pin"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
