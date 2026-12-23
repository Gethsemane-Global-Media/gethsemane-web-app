import React, { useEffect, useRef, useState } from 'react';
import { seek, usePlayer } from '../../services/audioPlayer';
import { SubtitleLine, lineAt } from '../../services/subtitleService';
import { clock } from '../../utils/time';

/** The words of the message, moving with the sound. Tap a line to hear it. */
export const SubtitlesPanel: React.FC<{ lines: SubtitleLine[]; className?: string }> = ({ lines, className = '' }) => {
  const current = usePlayer((p) => lineAt(lines, p.position + 0.15));
  const box = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const first = useRef(true);

  useEffect(() => {
    if (!following || !box.current) return;
    const line = box.current.querySelector<HTMLElement>(`[data-line="${Math.max(0, current)}"]`);
    if (!line) return;
    const still = first.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    first.current = false;
    box.current.scrollTo({
      top: line.offsetTop - box.current.clientHeight * 0.32,
      behavior: still ? 'auto' : 'smooth',
    });
  }, [current, following]);

  const stopFollowing = () => setFollowing(false);

  return (
    <div className={`relative min-h-0 ${className}`}>
      <div
        ref={box}
        onWheel={stopFollowing}
        onTouchMove={stopFollowing}
        tabIndex={0}
        role="group"
        aria-label="Subtitles"
        className="scrollbar-hide relative h-full overflow-y-auto py-4 [mask-image:linear-gradient(to_bottom,transparent,#000_10%,#000_86%,transparent)]"
      >
        {lines.map((line, index) => {
          const spoken = index === current;
          return (
            <button
              key={`${line.start}-${index}`}
              type="button"
              data-line={index}
              aria-current={spoken ? 'true' : undefined}
              aria-label={`${line.text} Play from ${clock(line.start)}`}
              onClick={() => {
                seek(line.start);
                setFollowing(true);
              }}
              className={`block w-full rounded-xl px-2 py-2 text-left text-[19px] font-semibold leading-snug transition-colors duration-300 hover:bg-white/5 lg:text-[22px] ${
                spoken ? 'text-white' : index < current ? 'text-white/45' : 'text-white/60'
              }`}
            >
              {line.text}
            </button>
          );
        })}
        <div className="h-[55%]" aria-hidden="true" />
      </div>
      {!following && (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="absolute bottom-3 left-1/2 min-h-[40px] -translate-x-1/2 rounded-full bg-[#F9FFF5] px-4 text-sm font-semibold text-[#1B2A0E] shadow-lg"
        >
          Back to now
        </button>
      )}
    </div>
  );
};
