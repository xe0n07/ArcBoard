import { useEffect, useState } from 'react';

interface Burst {
  id: number;
  x: number;
  y: number;
}

/**
 * Subtle click-only radial burst on pointer-fine desktop devices.
 * Respects prefers-reduced-motion and renders zero trailing cursor follower.
 */
export function ClickBurstLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    let counter = 0;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      counter += 1;
      const id = counter;
      setBursts((prev) => [...prev.slice(-3), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 260);
    };

    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onDown);
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[999] overflow-hidden">
      {bursts.map((b) => (
        <span
          key={b.id}
          className="click-burst-ring fixed left-0 top-0"
          style={{ transform: `translate3d(${b.x}px, ${b.y}px, 0)` }}
        />
      ))}
    </div>
  );
}
