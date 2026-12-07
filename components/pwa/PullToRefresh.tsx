'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export function PullToRefresh({
  enabled = true,
  onRefresh,
  threshold = 150,
}: {
  enabled?: boolean;
  onRefresh?: () => void | Promise<void>;
  threshold?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const targetRef = useRef<EventTarget | null>(null);
  const pullDistanceRef = useRef(0);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const container = document.body;
    if (!container) return;

    const DEAD_ZONE_PX = 28;
    const DAMPING = 0.45;

    const hasScrolledAncestor = (target: EventTarget | null): boolean => {
      let node = target instanceof HTMLElement ? target : null;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node.dataset?.noPullToRefresh !== undefined) return true;
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 2 &&
          node.scrollTop > 0
        ) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const resetPull = () => {
      startYRef.current = null;
      startXRef.current = null;
      targetRef.current = null;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || window.scrollY > 0 || isRefreshing) return;
      if (hasScrolledAncestor(event.target)) return;
      const touch = event.touches[0];
      startYRef.current = touch.clientY;
      startXRef.current = touch.clientX;
      targetRef.current = event.target;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (startYRef.current === null || startXRef.current === null || event.touches.length !== 1) {
        resetPull();
        return;
      }
      if (window.scrollY > 0 || isRefreshing || hasScrolledAncestor(targetRef.current)) {
        resetPull();
        return;
      }

      const touch = event.touches[0];
      const deltaY = touch.clientY - startYRef.current;
      const deltaX = touch.clientX - startXRef.current;

      // Cancel if user is scrolling up or swiping horizontally
      if (deltaY <= 0 || Math.abs(deltaX) > Math.abs(deltaY)) {
        if (pullDistanceRef.current > 0) resetPull();
        return;
      }

      const effectiveDelta = deltaY - DEAD_ZONE_PX;
      if (effectiveDelta > 0) {
        const next = Math.min(effectiveDelta * DAMPING, threshold * 1.4);
        pullDistanceRef.current = next;
        setPullDistance(next);
      }
    };

    const onTouchEnd = async () => {
      if (isRefreshing) {
        resetPull();
        return;
      }

      if (pullDistanceRef.current >= threshold) {
        setIsRefreshing(true);
        try {
          if (onRefresh) await onRefresh();
        } finally {
          setIsRefreshing(false);
          resetPull();
        }
        return;
      }

      resetPull();
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('touchend', onTouchEnd, { passive: true });
    container.addEventListener('touchcancel', resetPull, { passive: true });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('touchcancel', resetPull);
    };
  }, [enabled, threshold, isRefreshing, onRefresh]);

  if (!enabled) return null;

  const progress = Math.min(pullDistance / threshold, 1);

  return (
    <div
      ref={containerRef}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[220] flex justify-center"
      style={{ transform: `translateY(${Math.max(0, pullDistance - 24)}px)`, opacity: pullDistance > 0 ? 1 : 0, transition: 'transform 120ms ease-out, opacity 120ms ease-out' }}
    >
      <div className="mt-3 flex items-center gap-2 rounded-full border border-gold/30 bg-[#111111]/90 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-gold shadow-lg backdrop-blur-sm">
        <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : ''} style={{ transform: `rotate(${progress * 180}deg)` }} />
        <span>{isRefreshing ? 'Refreshing...' : pullDistance >= threshold ? 'Release to refresh' : 'Pull to refresh'}</span>
      </div>
    </div>
  );
}
