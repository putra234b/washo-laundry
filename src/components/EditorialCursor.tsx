import { useEffect, useRef, useState } from 'react';

export function EditorialCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reduced.matches) {
      return;
    }
    setEnabled(true);

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;

    const handleMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest('button, a, input, select, textarea, [data-cursor="expand"]')
      );
      setExpanded(interactive);
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (dotRef.current) {
            dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
          }
        });
      }
    };

    const handleLeave = () => {
      if (dotRef.current) {
        dotRef.current.style.transform = 'translate3d(-100px, -100px, 0)';
      }
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-50 pointer-events-none transition-[width,height,border-color,background-color] duration-200 ease-out rounded-full border border-[#082452]/50"
      style={{
        width: expanded ? '34px' : '14px',
        height: expanded ? '34px' : '14px',
        backgroundColor: expanded ? 'rgba(8, 36, 82, 0.08)' : 'transparent',
        transform: 'translate3d(-100px, -100px, 0)',
      }}
    />
  );
}
