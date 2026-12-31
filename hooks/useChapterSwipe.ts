import { RefObject, useEffect, useRef } from 'react';

const MIN_DISTANCE = 80;
const MAX_TIME = 700;
/** How much longer a swipe must be sideways than up or down. */
const SIDEWAYS = 2.5;
/** Phones use a swipe from the edge to go back. */
const EDGE = 28;
/** After this many pixels the finger is either scrolling or swiping, and stays so. */
const DECIDE_AFTER = 12;

/**
 * Turns a clear sideways swipe into the next or previous chapter. Scrolling with a
 * slanted thumb, pinching, a slow drag and a swipe from the screen edge are ignored.
 */
export const useChapterSwipe = (
  ref: RefObject<HTMLElement | null>,
  isEnabled: boolean,
  onNext: () => void,
  onPrevious: () => void
) => {
  const latest = useRef({ isEnabled, onNext, onPrevious });
  latest.current = { isEnabled, onNext, onPrevious };

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let start: { x: number; y: number; time: number } | null = null;
    let isSideways: boolean | null = null;

    const cancel = () => {
      start = null;
    };
    const handleStart = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0];
      const isAtEdge = x < EDGE || x > window.innerWidth - EDGE;
      start = event.touches.length === 1 && !isAtEdge ? { x, y, time: event.timeStamp } : null;
      isSideways = null;
    };
    const handleMove = (event: TouchEvent) => {
      if (!start || isSideways !== null) return;
      const x = Math.abs(event.touches[0].clientX - start.x);
      const y = Math.abs(event.touches[0].clientY - start.y);
      if (Math.max(x, y) < DECIDE_AFTER) return;
      isSideways = x > y * 1.5;
      if (!isSideways) cancel();
    };
    const handleEnd = (event: TouchEvent) => {
      if (!start || !isSideways || !latest.current.isEnabled) return cancel();
      const x = event.changedTouches[0].clientX - start.x;
      const y = Math.abs(event.changedTouches[0].clientY - start.y);
      const time = event.timeStamp - start.time;
      cancel();
      if (Math.abs(x) < MIN_DISTANCE || Math.abs(x) < y * SIDEWAYS || time > MAX_TIME) return;
      if (x < 0) latest.current.onNext();
      else latest.current.onPrevious();
    };

    element.addEventListener('touchstart', handleStart, { passive: true });
    element.addEventListener('touchmove', handleMove, { passive: true });
    element.addEventListener('touchend', handleEnd, { passive: true });
    element.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      element.removeEventListener('touchstart', handleStart);
      element.removeEventListener('touchmove', handleMove);
      element.removeEventListener('touchend', handleEnd);
      element.removeEventListener('touchcancel', cancel);
    };
  }, [ref]);
};
