import React, { useEffect, useRef, useState } from 'react';
import { seek, usePlayer } from '../../services/audioPlayer';
import { startReport, useReportsOpen, useReportThanks } from '../../services/reports';
import type { Sermon } from '../../services/sermonService';
import { SubtitleLine, lineAt } from '../../services/subtitleService';
import { clock } from '../../utils/time';
import { FlagGlyph } from './icons';

const pill = 'pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-lg cursor-pointer';

/** The words of the message, moving with the sound. Tap a line to hear it. */
export const SubtitlesPanel: React.FC<{ sermon: Sermon; lines: SubtitleLine[]; className?: string }> = ({ sermon, lines, className = '' }) => {
  const current = usePlayer((p) => lineAt(lines, p.position + 0.15));
  const box = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const first = useRef(true);
  const thanks = useReportThanks();
  const reportsOpen = useReportsOpen();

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

  /** The line a listener means: the one being spoken, or, after scrolling by hand, the one in the middle of the view. */
  const lineInMind = (): number => {
    const view = box.current;
    if (following || !view) return current;
    const middle = view.scrollTop + view.clientHeight / 2;
    return [...view.querySelectorAll<HTMLElement>('[data-line]')].filter((line) => line.offsetTop <= middle).length - 1;
  };

  return (
    <div className={`relative min-h-0 ${className}`}>
      <div
        ref={box}
        onWheel={stopFollowing}
        onTouchMove={stopFollowing}
        tabIndex={0}
        role="group"
        aria-label="Subtitles"
        className="scrollbar-hide relative h-full overflow-y-auto py-4 [mask-image:linear-gradient(to_bottom,transparent,#000_10%,#000_76%,transparent_96%)]"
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
              className={`block w-full rounded-xl px-2 py-2 text-left text-[19px] font-semibold leading-snug transition-colors duration-300 hover:bg-brand-white/5 lg:text-[22px] ${
                spoken ? 'text-white' : index < current ? 'text-white/45' : 'text-white/60'
              }`}
            >
              {line.text}
            </button>
          );
        })}
        <div className="h-[55%]" aria-hidden="true" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center gap-2">
        {thanks ? (
          <p role="status" className="rounded-full bg-[#F9FFF5] px-4 py-3 text-center text-sm font-semibold text-[#1B2A0E] shadow-lg">{thanks}</p>
        ) : (
          <>
            {!following && (
              <button type="button" onClick={() => setFollowing(true)} className={`${pill} bg-[#F9FFF5] text-[#1B2A0E]`}>
                Back to now
              </button>
            )}
            {reportsOpen && (
              <button
                type="button"
                aria-label="Report a wrong word"
                onClick={() => startReport(sermon, lines, lineInMind())}
                className={`${pill} bg-[#2C4217] text-white hover:bg-[#38531E]`}
              >
                <FlagGlyph className="h-4 w-4" />
                Wrong word?
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
