import React, { useEffect, useState } from 'react';
import {
  BACK_SECONDS,
  FORWARD_SECONDS,
  SPEEDS,
  neighbour,
  playNeighbour,
  setSleep,
  setSpeed,
  skip,
  togglePlay,
  usePlayer,
} from '../../services/audioPlayer';
import { hasStreamableAudio } from '../../services/sermonService';
import { Menu } from './Menu';
import { MoonGlyph, NextGlyph, PauseGlyph, PlayGlyph, PreviousGlyph, SkipGlyph, Spinner } from './icons';

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';

export const PlayButton: React.FC<{ className: string; glyph?: string }> = ({ className, glyph = 'w-7 h-7' }) => {
  const status = usePlayer((p) => p.status);
  const label = status === 'playing' || status === 'loading' ? 'Pause' : status === 'error' ? 'Try again' : 'Play';
  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={label}
      title={label}
      className={`flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${focusRing} ${className}`}
    >
      {status === 'loading' ? (
        <Spinner className={glyph} />
      ) : status === 'playing' ? (
        <PauseGlyph className={glyph} />
      ) : (
        <PlayGlyph className={glyph} />
      )}
    </button>
  );
};

/** Previous, back, play, ahead, next. */
export const Transport: React.FC<{ size: 'large' | 'compact' }> = ({ size }) => {
  const next = usePlayer((p) => neighbour(1, p));
  const previous = usePlayer((p) => neighbour(-1, p));
  const inSeries = usePlayer((p) => p.series.length > 1);
  const large = size === 'large';
  const side = `flex items-center justify-center rounded-full transition-colors disabled:opacity-30 ${focusRing} ${
    large ? 'h-14 w-14 hover:bg-white/10' : 'h-11 w-11 hover:bg-brand-nav-active-bg'
  }`;
  const nextPlays = Boolean(next && hasStreamableAudio(next));
  const previousPlays = Boolean(previous && hasStreamableAudio(previous));

  return (
    <div className={`flex items-center justify-center ${large ? 'gap-1 sm:gap-3' : 'gap-0.5'}`}>
      {inSeries && (
        <button
          type="button"
          className={side}
          disabled={!previousPlays}
          onClick={() => playNeighbour(-1)}
          aria-label="Previous in the series"
          title="Previous in the series"
        >
          <PreviousGlyph className={large ? 'h-7 w-7' : 'h-5 w-5'} />
        </button>
      )}
      <button type="button" className={side} onClick={() => skip(-BACK_SECONDS)} aria-label={`Back ${BACK_SECONDS} seconds`} title={`Back ${BACK_SECONDS} seconds`}>
        <SkipGlyph back seconds={BACK_SECONDS} className={large ? 'h-10 w-10' : 'h-7 w-7'} />
      </button>
      <PlayButton
        className={large ? 'mx-1 h-[72px] w-[72px] bg-[#F9FFF5] text-[#1B2A0E] shadow-lg' : 'mx-1 h-11 w-11 bg-brand-primary text-white hover:bg-[#356600]'}
        glyph={large ? 'h-9 w-9' : 'h-6 w-6'}
      />
      <button type="button" className={side} onClick={() => skip(FORWARD_SECONDS)} aria-label={`Ahead ${FORWARD_SECONDS} seconds`} title={`Ahead ${FORWARD_SECONDS} seconds`}>
        <SkipGlyph seconds={FORWARD_SECONDS} className={large ? 'h-10 w-10' : 'h-7 w-7'} />
      </button>
      {inSeries && (
        <button
          type="button"
          className={side}
          disabled={!nextPlays}
          onClick={() => playNeighbour(1)}
          aria-label="Next in the series"
          title={next && !nextPlays ? 'The next message is only on Telegram for now' : 'Next in the series'}
        >
          <NextGlyph className={large ? 'h-7 w-7' : 'h-5 w-5'} />
        </button>
      )}
    </div>
  );
};

export const SpeedMenu: React.FC<{ className: string; align?: 'left' | 'center' | 'right' }> = ({ className, align }) => {
  const speed = usePlayer((p) => p.speed);
  return (
    <Menu
      label={`Speed, now ${speed} times`}
      title="Speed"
      align={align}
      className={className}
      button={<span className="text-sm font-semibold tabular-nums">{speed}×</span>}
      items={SPEEDS.map((value) => ({
        label: value === 1 ? '1× (normal)' : `${value}×`,
        selected: value === speed,
        onSelect: () => setSpeed(value),
      }))}
    />
  );
};

export const SleepMenu: React.FC<{ className: string; align?: 'left' | 'center' | 'right' }> = ({ className, align }) => {
  const sleep = usePlayer((p) => p.sleep);
  const [, tick] = useState(0);
  useEffect(() => {
    if (sleep?.kind !== 'time') return undefined;
    const timer = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [sleep]);

  const left = sleep?.kind === 'time' ? Math.max(1, Math.ceil((sleep.endsAt - Date.now()) / 60000)) : 0;
  const status = !sleep ? 'off' : sleep.kind === 'end' ? 'at the end of this message' : `in ${left} minutes`;

  return (
    <Menu
      label={`Sleep timer, ${status}`}
      title="Stop playing after"
      align={align}
      className={className}
      button={
        <span className="flex items-center gap-1.5">
          <MoonGlyph className="h-[22px] w-[22px]" />
          {sleep && <span className="text-xs font-semibold tabular-nums">{sleep.kind === 'end' ? 'End' : `${left}m`}</span>}
        </span>
      }
      items={[
        ...[15, 30, 45, 60].map((minutes) => ({ label: `${minutes} minutes`, onSelect: () => setSleep(minutes) })),
        { label: 'End of this message', selected: sleep?.kind === 'end', onSelect: () => setSleep('end') },
        ...(sleep ? [{ label: 'Turn off', onSelect: () => setSleep(null) }] : []),
      ]}
    />
  );
};
