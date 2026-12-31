import React, { useEffect } from 'react';
import {
  FORWARD_SECONDS,
  closePlayer,
  setExpanded,
  setSubtitlesOn,
  setVolume,
  skip,
  usePlayer,
} from '../../services/audioPlayer';
import { isGuest } from '../../services/guest';
import { Sermon } from '../../services/sermonService';
import { listParts } from '../../services/series';
import { lineAt, useSubtitles } from '../../services/subtitleService';
import { partTitle } from '../../utils/messageCover';
import { roughly } from '../../utils/time';
import { PlayButton, SleepMenu, SpeedMenu, Transport } from './Controls';
import { Cover } from './Cover';
import { SeekBar } from './SeekBar';
import { CloseGlyph, ExpandGlyph, NotesGlyph, SkipGlyph, SubtitlesGlyph, VolumeGlyph } from './icons';

const Progress: React.FC = () => {
  const percent = usePlayer((p) => (p.duration ? Math.round((p.position / p.duration) * 1000) / 10 : 0));
  return (
    <span className="absolute inset-x-3 bottom-0 h-[3px] overflow-hidden rounded-full bg-brand-white/15" aria-hidden="true">
      <span className="block h-full rounded-full bg-[#B9DB9D]" style={{ width: `${percent}%` }} />
    </span>
  );
};

const Status: React.FC = () => {
  const status = usePlayer((p) => p.status);
  const speaker = usePlayer((p) => p.sermon?.speaker);
  const minutesLeft = usePlayer((p) => (p.duration ? Math.max(1, Math.round((p.duration - p.position) / 60)) : 0));
  const passed = usePlayer((p) => p.passed);
  if (status === 'error') return <>Couldn’t reach the audio. Tap play to try again.</>;
  if (passed) return <>{passed.atEnd ? 'Last part you can play here' : `Went past ${listParts(passed.parts)}`}</>;
  if (status === 'loading') return <>Loading</>;
  return <>{minutesLeft ? `${roughly(minutesLeft * 60)} left` : speaker}</>;
};

/** Stays above the tabs on a phone and along the bottom on a computer while people use the app. */
export const MiniPlayer: React.FC<{ onOpenNotes?: (sermon: Sermon) => void }> = ({ onOpenNotes }) => {
  const sermon = usePlayer((p) => p.sermon);
  const expanded = usePlayer((p) => p.expanded);
  const playing = usePlayer((p) => p.status === 'playing' || p.status === 'loading');
  const subtitlesOn = usePlayer((p) => p.subtitlesOn);
  const volume = usePlayer((p) => p.volume);
  const lines = useSubtitles(sermon);
  // A shared sermon has no tabs or side menu beside the player.
  const guest = isGuest();
  const spoken = usePlayer((p) => {
    const line = lines[lineAt(lines, p.position + 0.15)];
    return line && p.position <= line.end + 1 ? line.text : '';
  });

  // Pages leave room for the player through this variable.
  useEffect(() => {
    document.documentElement.classList.toggle('has-player', Boolean(sermon));
    return () => document.documentElement.classList.remove('has-player');
  }, [sermon]);

  if (!sermon || expanded) return null;

  const tool =
    'flex h-11 min-w-[44px] items-center justify-center rounded-full px-2 text-brand-dark hover:bg-brand-nav-active-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary';

  return (
    <section aria-label="Audio player">
      {/* Phone */}
      <div className={`fixed inset-x-0 z-30 mx-auto max-w-md px-3 lg:hidden ${guest ? 'bottom-[max(12px,env(safe-area-inset-bottom))]' : 'bottom-[98px]'}`}>
        <div className="relative flex items-center gap-1 rounded-[20px] bg-[#1F3010] p-2 pr-1.5 text-white shadow-lg">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`Open the player: ${sermon.title}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <Cover sermon={sermon} className="h-12 w-12 shrink-0 rounded-xl" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{partTitle(sermon)}</span>
              <span className="block truncate text-xs text-white/75">
                <Status />
              </span>
            </span>
          </button>
          <PlayButton className="h-11 w-11" glyph="h-6 w-6" />
          {playing ? (
            <button
              type="button"
              onClick={() => skip(FORWARD_SECONDS)}
              aria-label={`Ahead ${FORWARD_SECONDS} seconds`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <SkipGlyph seconds={FORWARD_SECONDS} className="h-7 w-7" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => closePlayer()}
              aria-label="Close the player"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <CloseGlyph className="h-5 w-5" />
            </button>
          )}
          <Progress />
        </div>
      </div>

      {/* Computer */}
      <div className={`fixed bottom-0 right-0 z-30 hidden border-t border-gray-200 bg-white lg:block ${guest ? 'left-0' : 'left-64'}`}>
        {subtitlesOn && spoken && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            title="Open the subtitles"
            className="block w-full border-b border-gray-100 bg-brand-bg px-8 py-2 text-center text-[15px] font-medium leading-snug text-brand-dark"
          >
            <span className="mx-auto line-clamp-2 max-w-4xl">{spoken}</span>
          </button>
        )}
        <div className="grid h-[88px] grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-4 px-5">
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label={`Open the player: ${sermon.title}`}
              className="flex min-w-0 items-center gap-3 rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
            >
              <Cover sermon={sermon} className="h-14 w-14 shrink-0 rounded-xl" />
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-semibold leading-tight text-brand-dark">{sermon.title}</span>
                <span className="mt-0.5 block truncate text-xs text-brand-neutral">{sermon.speaker}</span>
              </span>
            </button>
            {onOpenNotes && (
              <button type="button" className={`${tool} shrink-0`} onClick={() => onOpenNotes(sermon)} aria-label="Open this message’s notes" title="Open this message’s notes">
                <NotesGlyph className="h-[22px] w-[22px]" />
              </button>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-center text-brand-dark">
            <Transport size="compact" />
            <SeekBar tone="light" layout="inline" />
          </div>
          <div className="flex items-center justify-end">
            {lines.length > 0 && (
              <button
                type="button"
                onClick={() => setSubtitlesOn(!subtitlesOn)}
                aria-pressed={subtitlesOn}
                aria-label="Subtitles"
                title={subtitlesOn ? 'Hide subtitles' : 'Show subtitles'}
                className={`${tool} ${subtitlesOn ? 'text-brand-primary' : 'opacity-60'}`}
              >
                <SubtitlesGlyph className="h-[22px] w-[22px]" />
              </button>
            )}
            <SpeedMenu className={tool} />
            <SleepMenu className={tool} align="right" />
            <div className="hidden items-center xl:flex">
              <button
                type="button"
                className={tool}
                aria-label={volume === 0 ? 'Turn the sound on' : 'Mute'}
                title={volume === 0 ? 'Turn the sound on' : 'Mute'}
                onClick={() => setVolume(volume === 0 ? 1 : 0)}
              >
                <VolumeGlyph muted={volume === 0} className="h-[22px] w-[22px]" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Volume"
                className="player-range w-20"
                style={
                  {
                    '--range-fill': 'rgb(var(--line-green))',
                    '--range-track': `linear-gradient(to right, rgb(var(--line-green)) ${volume * 100}%, rgb(var(--bg-gray-200)) ${volume * 100}%)`,
                  } as React.CSSProperties
                }
              />
            </div>
            <button type="button" className={tool} onClick={() => setExpanded(true)} aria-label="Open the full player" title="Open the full player">
              <ExpandGlyph className="h-5 w-5" />
            </button>
            <button type="button" className={tool} onClick={() => closePlayer()} aria-label="Close the player" title="Close the player">
              <CloseGlyph className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
