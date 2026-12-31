import { useEffect, useRef, useState } from 'react';

export function FuturisticCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const canHover =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover) return;

    setEnabled(true);
    document.documentElement.classList.add('custom-cursor-active');

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;

    const handleMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      setVisible(true);
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const isClickable = Boolean(
        el?.closest('a, button, input, select, textarea, label, [role="button"], .cursor-grab')
      );
      setInteractive(isClickable);
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleLeave = () => setVisible(false);

    const loop = () => {
      ringX += (targetX - ringX) * 0.18;
      ringY += (targetY - ringY) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('mouseup', handleUp);
    document.addEventListener('mouseleave', handleLeave);
    rafId = requestAnimationFrame(loop);

    return () => {
      document.documentElement.classList.remove('custom-cursor-active');
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[999] overflow-hidden">
      {/* Trailing magnetic reticle ring */}
      <div
        ref={ringRef}
        className={`fixed left-0 top-0 rounded-full border transition-[width,height,border-color,background-color,opacity] duration-150 ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${
          pressed
            ? 'h-7 w-7 border-zinc-950 bg-zinc-950/15'
            : interactive
            ? 'h-11 w-11 border-zinc-950 bg-zinc-950/8 backdrop-blur-[1px]'
            : 'h-8 w-8 border-zinc-900/45 bg-white/10'
        }`}
      />
      {/* Crisp precision pointer tip */}
      <div
        ref={dotRef}
        className={`fixed left-0 top-0 rounded-full transition-[width,height,background-color,opacity] duration-100 ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${
          interactive
            ? 'h-2.5 w-2.5 bg-zinc-950 ring-2 ring-white/80'
            : 'h-1.5 w-1.5 bg-zinc-950'
        }`}
      />
    </div>
  );
}
