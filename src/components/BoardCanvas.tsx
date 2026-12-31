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
import { THEME_MAP } from '../data/presets';
import type { BoardState, DeviceTarget, ItemPlacement, PreviewMode } from '../types';
import { clampPlacement } from '../utils/boardLogic';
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
  onBringToFront?: (id: string, device: DeviceTarget) => void;
  onDeleteGoal?: (id: string) => void;
  className?: string;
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
  onBringToFront,
  onDeleteGoal,
  className = '',
}: BoardCanvasProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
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
  const isLaptop = device === 'laptop';
  const canonicalWidth = isLaptop ? 640 : 292;
  const responsiveFactor = Math.max(0.24, Math.min(1.16, containerWidth / canonicalWidth));
  const isMini = (!isLaptop && containerWidth < 165) || (isLaptop && containerWidth < 340);
  const selectedGoal = board.goals.find((g) => g.id === selectedGoalId) || null;
  const sortedGoals = [...board.goals].sort((a, b) => a[device].zIndex - b[device].zIndex);

  const handlePointerDown = (e: React.PointerEvent, goalId: string) => {
    if (!interactive || !surfaceRef.current) return;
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

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState || !onUpdatePlacement) return;
    const goal = board.goals.find((g) => g.id === dragState.goalId);
    if (!goal) return;
    const dxPct = ((e.clientX - dragState.startClientX) / dragState.rectWidth) * 100;
    const dyPct = ((e.clientY - dragState.startClientY) / dragState.rectHeight) * 100;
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
    setDragState(null);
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

  const clockColor = theme.isDark
    ? 'text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]'
    : 'text-zinc-900/90 drop-shadow-[0_1px_10px_rgba(255,255,255,0.7)]';

  const phoneOuterRadius = Math.max(14, Math.round(42 * responsiveFactor));
  const phoneInnerRadius = Math.max(11, Math.round(34 * responsiveFactor));
  const phoneBezelPad = Math.max(3, Math.round(8 * responsiveFactor));
  const islandWidth = Math.max(18, Math.round(68 * responsiveFactor));
  const islandHeight = Math.max(5, Math.round(18 * responsiveFactor));
  const bottomBtnSize = Math.max(12, Math.round(28 * responsiveFactor));

  const titleText = board.title.trim();
  const showBoardTitle = board.showTitle && Boolean(titleText);

  const renderedBoardTitle = showBoardTitle ? (
    <div
      className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-[6%]"
      style={{ top: isLaptop ? (previewMode === 'lock' ? '26.5%' : '8%') : previewMode === 'lock' ? '24%' : '8%' }}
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

  const wallpaperSurface = (
    <div
      ref={surfaceRef}
      data-testid={`board-surface-${device}`}
      onClick={() => interactive && onSelectGoal?.(null)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        borderRadius: isLaptop ? `${Math.max(4, Math.round(10 * responsiveFactor))}px` : `${phoneInnerRadius}px`,
      }}
      className={`relative w-full overflow-hidden select-none ${theme.surfaceClass} ${
        isLaptop ? 'aspect-[16/10]' : 'aspect-[9/19.5]'
      }`}
    >
      {/* Subtle architectural cutting-mat ruled border frame on grid themes */}
      {theme.isGrid && (
        <div
          className="pointer-events-none absolute inset-[3.2%] z-0 rounded-[2px]"
          style={{
            border: `1.5px solid ${theme.frameAccent}`,
          }}
        />
      )}

      {/* Subtle overhead ambient depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.12),transparent_62%),radial-gradient(ellipse_at_center,transparent_52%,rgba(0,0,0,0.18)_100%)]" />

      {/* iPhone Lock Screen chrome */}
      {previewMode === 'lock' && !isLaptop && (
        <div className="pointer-events-none relative z-20 flex flex-col items-center pt-[4.5%]">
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

      {/* MacBook Pro screen-only top center notch */}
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

      {/* MacBook Lock Screen chrome */}
      {previewMode === 'lock' && isLaptop && (
        <div className="pointer-events-none absolute inset-x-0 top-[7.5%] z-20 text-center">
          {!isMini && (
            <div
              className={`font-medium tracking-tight opacity-85 whitespace-nowrap ${clockColor}`}
              style={{ fontSize: `${Math.max(5.5, Math.round(11.5 * responsiveFactor))}px` }}
            >
              Wednesday, December 30
            </div>
          )}
          <div
            className={`font-display font-bold leading-[0.95] tracking-tight tabular-nums ${clockColor}`}
            style={{ fontSize: `${Math.max(14, Math.round(58 * responsiveFactor))}px` }}
          >
            9:41
          </div>
        </div>
      )}

      {renderedBoardTitle}

      {/* Home screen icon grid preview */}
      {previewMode === 'home' && !isLaptop && (
        <div className="pointer-events-none relative z-20 grid grid-cols-4 gap-[10%] px-[10%] pt-[18%] opacity-35">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-lg border border-white/40 bg-white/25 backdrop-blur-sm" />
          ))}
        </div>
      )}

      {/* Pinned artifacts */}
      {sortedGoals.map((goal, idx) => {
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
            className={`${
              interactive ? 'cursor-grab active:cursor-grabbing touch-none' : 'pointer-events-none'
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
        <div className="pointer-events-none absolute inset-x-0 bottom-[5.5%] z-20 flex items-center justify-between px-[9%]">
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
            className="rounded-full bg-white/75"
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
      {showDemoCursor && (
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
        /* Apple MacBook Pro 16" Display Only (no laptop base) with ultra-thin black bezel & metallic rim */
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

      {interactive && showToolbar && selectedGoal && (
        <div
          className="glass-panel mt-3 flex flex-wrap items-center justify-center gap-1 rounded-2xl px-2.5 py-1.5"
          role="toolbar"
          aria-label="Pin transform controls"
        >
          <button
            type="button"
            onClick={() => nudgeSelected({ scale: -0.08 })}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-white"
            title="Shrink"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => nudgeSelected({ scale: 0.08 })}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-white"
            title="Enlarge"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <span className="mx-0.5 h-4 w-px bg-zinc-900/10" />
          <button
            type="button"
            onClick={() => nudgeSelected({ rotation: -3 })}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-white"
            title="Rotate left"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => nudgeSelected({ rotation: 3 })}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-white"
            title="Rotate right"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <span className="mx-0.5 h-4 w-px bg-zinc-900/10" />
          <button
            type="button"
            onClick={() => onBringToFront?.(selectedGoal.id, device)}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-zinc-700 transition hover:bg-white"
            title="Bring to front"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Front</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteGoal?.(selectedGoal.id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50"
            title="Remove pin"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
