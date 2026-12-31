import React, { useEffect, useRef, useState } from 'react';

/** How far to scroll one way before the header follows, so a trembling finger doesn't make it flicker. */
const TURN = 12;

interface Props {
  children: React.ReactNode;
  className?: string;
  /** The header's own background once the page scrolls under it: its color, and how far it reaches past the header. */
  backdrop?: string;
}

type Place = 'resting' | 'shown' | 'hidden';

/**
 * A header that leaves on the way down and comes back on the first scroll up,
 * from anywhere on the page. No parent below the scrolling one may have an
 * overflow of hidden or auto, or the header can't stick.
 */
export const RevealHeader: React.FC<Props> = ({ children, className = 'top-0', backdrop = 'inset-0 bg-brand-bg' }) => {
  const root = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>('resting');

  useEffect(() => {
    let now: Place = 'resting';
    // The furthest point reached in the direction people are going.
    let turnedAt = 0;

    const update = (scroller: Element) => {
      const element = root.current;
      if (!element) return;
      const page = scroller === document.scrollingElement;
      // Phones report places past either end while the page bounces.
      const y = Math.min(Math.max(scroller.scrollTop, 0), scroller.scrollHeight - scroller.clientHeight);
      // A sticky header stops inside the padding of the part that scrolls.
      const pixels = (value: string) => parseFloat(value) || 0;
      const inside = page ? 0 : scroller.getBoundingClientRect().top + pixels(getComputedStyle(scroller).paddingTop);
      const edge = inside + pixels(getComputedStyle(element).top);

      let next = now;
      if (y <= 1 || element.getBoundingClientRect().top > edge + 1) {
        turnedAt = y;
        next = 'resting';
      } else if (now === 'hidden') {
        turnedAt = Math.max(turnedAt, y);
        if (turnedAt - y > TURN) next = 'shown';
      } else {
        turnedAt = Math.min(turnedAt, y);
        next = y - turnedAt > TURN ? 'hidden' : 'shown';
      }
      if (next === now) return;
      now = next;
      turnedAt = y;
      setPlace(next);
    };

    const onScroll = ({ target }: Event) => {
      const scroller = target === document ? document.scrollingElement : (target as Element);
      if (scroller && root.current && scroller.contains(root.current)) update(scroller);
    };
    // Reaching a button with the keyboard brings the header back too.
    const onFocus = () => {
      if (now !== 'hidden') return;
      now = 'shown';
      turnedAt = Infinity;
      setPlace(now);
    };

    const element = root.current;
    // Scroll events don't bubble; listening on the way down catches the page and any scrolling part of it.
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    element?.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      element?.removeEventListener('focusin', onFocus);
    };
  }, []);

  return (
    <div ref={root} className={`pointer-events-none sticky z-30 ${className}`}>
      <div
        className={`pointer-events-auto relative transition-transform duration-200 ease-out motion-reduce:transition-none ${
          place === 'hidden' ? '-translate-y-[calc(100%+2rem)]' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className={`absolute shadow-sm transition-opacity duration-200 ${place === 'resting' ? 'opacity-0' : 'opacity-100'} ${backdrop}`}
        />
        <div className="relative">{children}</div>
      </div>
    </div>
  );
};
