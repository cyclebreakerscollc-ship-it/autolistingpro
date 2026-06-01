import { useEffect, useRef, useState } from "react";

interface PullToRefreshOptions {
  onRefresh: () => Promise<unknown> | void;
  threshold?: number;
  enabled?: boolean;
}

export function usePullToRefresh({ onRefresh, threshold = 70, enabled = true }: PullToRefreshOptions) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Refs hold latest values so the effect can register listeners exactly once
  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const distanceRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  const thresholdRef = useRef(threshold);

  useEffect(() => { onRefreshRef.current = onRefresh; }, [onRefresh]);
  useEffect(() => { thresholdRef.current = threshold; }, [threshold]);
  useEffect(() => { refreshingRef.current = refreshing; }, [refreshing]);

  useEffect(() => {
    if (!enabled) return;

    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || refreshingRef.current) return;
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = true;
      distanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullingRef.current || startYRef.current === null) return;
      const delta = e.touches[0].clientY - startYRef.current;
      if (delta > 0 && window.scrollY === 0) {
        const dampened = Math.min(delta * 0.5, thresholdRef.current * 1.5);
        distanceRef.current = dampened;
        setPullDistance(dampened);
      } else {
        distanceRef.current = 0;
        setPullDistance(0);
      }
    };

    const onTouchEnd = async () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;
      startYRef.current = null;
      const finalDist = distanceRef.current;
      const t = thresholdRef.current;
      if (finalDist >= t) {
        refreshingRef.current = true;
        setRefreshing(true);
        setPullDistance(t);
        try {
          await onRefreshRef.current();
        } finally {
          refreshingRef.current = false;
          setRefreshing(false);
          distanceRef.current = 0;
          setPullDistance(0);
        }
      } else {
        distanceRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [enabled]);

  return { pullDistance, refreshing, threshold };
}

export function PullToRefreshIndicator({ pullDistance, refreshing, threshold }: { pullDistance: number; refreshing: boolean; threshold: number }) {
  const visible = pullDistance > 0 || refreshing;
  if (!visible) return null;
  const ready = pullDistance >= threshold;
  return (
    <div
      className="md:hidden fixed top-0 left-0 right-0 flex items-center justify-center pointer-events-none z-[60] transition-transform"
      style={{ transform: `translateY(${Math.min(pullDistance, threshold * 1.5) - 20}px)` }}
      aria-hidden
    >
      <div className={`bg-card border rounded-full px-3 py-1.5 shadow-md text-xs font-medium flex items-center gap-2 ${ready || refreshing ? "text-primary" : "text-muted-foreground"}`}>
        <span className={`inline-block w-3 h-3 rounded-full border-2 border-current border-t-transparent ${refreshing ? "animate-spin" : ""}`} />
        {refreshing ? "Refreshing…" : ready ? "Release to refresh" : "Pull to refresh"}
      </div>
    </div>
  );
}
