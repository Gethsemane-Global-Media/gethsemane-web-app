import React, { useEffect, useRef, useState } from 'react';
import {
  closePlayer,
  dismissPassed,
  playMessage,
  setAutoNext,
  setExpanded,
  setSubtitlesOn,
  startOver,
  usePlayer,
} from '../../services/audioPlayer';
import { playedLabel, resumePoint, useListeningRecords } from '../../services/listeningStore';
import { Sermon, hasStreamableAudio } from '../../services/sermonService';
import { useDownloads } from '../../services/downloads';
import { whyPassed, withGaps } from '../../services/series';
import { useSubtitles } from '../../services/subtitleService';
import { formatDisplayDate } from '../../utils/dateUtils';
import { partTitle } from '../../utils/messageCover';
import { clock } from '../../utils/time';
import { SleepMenu, SpeedMenu, Transport } from './Controls';
import { Cover } from './Cover';
import { DownloadMenu } from './Download';
import { HeartButton } from './Heart';
import { SeekBar } from './SeekBar';
import { ShareButton } from './Share';
import { SubtitlesPanel } from './Subtitles';
import { CheckGlyph, ChevronDownGlyph, CloseGlyph, ListGlyph, NotesGlyph, SubtitlesGlyph } from './icons';

const tool =
  'flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-full px-3 text-white hover:bg-brand-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

const SeriesList: React.FC<{ current: Sermon; series: Sermon[] }> = ({ current, series }) => {
  const records = useListeningRecords();
  const autoNext = usePlayer((p) => p.autoNext || Boolean(p.seriesPlay));
  const downloads = useDownloads();
  return (
    <div className="flex h-full min-h-0 flex-col">
      <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-4 px-2 text-sm text-white/85">
        Play the next message by itself
        <input
          type="checkbox"
          role="switch"
          checked={autoNext}
          onChange={(event) => setAutoNext(event.target.checked)}
          className="player-switch"
        />
      </label>
      <ol className="scrollbar-hide min-h-0 flex-1 space-y-1 overflow-y-auto pb-6">
        {withGaps(series).map((part) => {
          const message = part.sermon;
          if (!message) {
            return (
              <li key={part.key} className="flex min-h-[44px] items-center gap-3 px-2 text-sm text-white/65">
                <span className="w-12 shrink-0 text-center">{part.label}</span>
                Not in the library
              </li>
            );
          }
          const isCurrent = message.id === current.id;
          const inApp = hasStreamableAudio(message);
          const record = records[message.id];
          const label = record && playedLabel(record);
          const place = record ? resumePoint(record) : 0;
          const detail = [
            isCurrent ? 'Playing now' : !inApp ? 'Opens in Telegram' : place ? `Stopped at ${clock(place)}` : clock(message.audio_duration_seconds || 0),
            downloads[message.id]?.status === 'done' && 'Downloaded',
            label,
          ].filter(Boolean);
          const inside = (
            <>
              <Cover sermon={message} className={`h-12 w-12 shrink-0 rounded-lg ${inApp ? '' : 'opacity-60'}`} />
              <span className="min-w-0 flex-1">
                <span className={`line-clamp-2 text-sm font-medium leading-snug ${isCurrent ? 'text-[#CBE8B3]' : ''}`}>
                  {partTitle(message)}
                </span>
                <span className="mt-0.5 block text-xs text-white/65">{detail.join(' · ')}</span>
              </span>
              {record?.played && <CheckGlyph className="h-5 w-5 shrink-0 text-[#B9DB9D]" />}
            </>
          );
          const row =
            'flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-brand-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
          return (
            <li key={message.id}>
              {inApp ? (
                <button type="button" onClick={() => void playMessage(message)} aria-current={isCurrent ? 'true' : undefined} className={`${row} ${isCurrent ? 'bg-brand-white/10' : ''}`}>
                  {inside}
                </button>
              ) : (
                <a href={message.telegram_audio_url} target="_blank" rel="noopener noreferrer" className={row}>
                  {inside}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

type Panel = 'cover' | 'subtitles' | 'series';

/** The whole-screen player. */
export const FullPlayer: React.FC<{ onOpenNotes?: (sermon: Sermon) => void }> = ({ onOpenNotes }) => {
  const sermon = usePlayer((p) => p.sermon);
  const expanded = usePlayer((p) => p.expanded);
  const series = usePlayer((p) => p.series);
  const status = usePlayer((p) => p.status);
  const resumedFrom = usePlayer((p) => p.resumedFrom);
  const subtitlesOn = usePlayer((p) => p.subtitlesOn);
  const passed = usePlayer((p) => p.passed);
  const lines = useSubtitles(sermon);
  const records = useListeningRecords();
  const [showSeries, setShowSeries] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const open = Boolean(sermon) && expanded;

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => setShowSeries(false), [open]);

  if (!sermon || !open) return null;

  const hasSeries = series.length > 1;
  const hasSubtitles = lines.length > 0;
  const panel: Panel = showSeries && hasSeries ? 'series' : hasSubtitles && subtitlesOn ? 'subtitles' : 'cover';
  const played = records[sermon.id] && playedLabel(records[sermon.id]);
  const wide = panel !== 'cover';

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setExpanded(false);
    }
    if (event.key !== 'Tab') return;
    const all = dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]');
    if (!all?.length) return;
    const [first, last] = [all[0], all[all.length - 1]];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={`Player: ${sermon.title}`}
      onKeyDown={onKeyDown}
      className="player-sheet fixed inset-0 z-[55] flex flex-col overflow-hidden bg-[#141F0A] text-white"
    >
      {/* Cut off here: a picture reaching past the player gives it hidden room to scroll, and a menu that opens then shifts everything up. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-40" aria-hidden="true">
        <Cover sermon={sermon} className="h-full w-full scale-125 !bg-transparent blur-3xl saturate-150" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1F3010]/60 via-[#17240B]/85 to-[#10190A]" aria-hidden="true" />

      <header className="relative flex items-center gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))] lg:px-8 lg:pt-6 short:pt-1">
        <button ref={closeButton} type="button" onClick={() => setExpanded(false)} aria-label="Make the player small" title="Make the player small" className={tool}>
          <ChevronDownGlyph className="h-7 w-7" />
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-medium text-white/80">{sermon.series?.title ?? 'Message'}</p>
        {onOpenNotes && (
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              onOpenNotes(sermon);
            }}
            aria-label="Open this message’s notes"
            title="Open this message’s notes"
            className={`${tool} shrink-0 text-sm font-semibold`}
          >
            <NotesGlyph className="h-[22px] w-[22px]" />
            Notes
          </button>
        )}
        <ShareButton sermon={sermon} iconOnly className={tool} />
        <button type="button" onClick={() => closePlayer()} aria-label="Stop and close the player" title="Stop and close the player" className={tool}>
          <CloseGlyph className="h-6 w-6" />
        </button>
      </header>

      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-6 pb-[max(16px,env(safe-area-inset-bottom))] lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-16 lg:px-10 lg:pb-10 short:grid short:max-w-5xl short:grid-cols-2 short:items-center short:gap-8 short:pb-2">
        {/* Words or series: takes the cover's place on a phone, sits beside it on a computer */}
        <div className={`min-h-0 flex-1 lg:order-2 lg:h-[min(74vh,720px)] short:order-2 short:h-full ${wide ? 'block' : 'hidden'}`}>
          {panel === 'subtitles' && <SubtitlesPanel key={sermon.id} sermon={sermon} lines={lines} className="h-full" />}
          {panel === 'series' && <SeriesList current={sermon} series={series} />}
        </div>

        <div className={`flex min-h-0 flex-col lg:order-1 short:order-1 ${
            wide ? '' : 'flex-1 lg:col-span-2 lg:mx-auto lg:w-full lg:max-w-md short:col-span-2 short:mx-auto short:w-full short:max-w-lg short:flex-none'
          }`}>
          <div className={`min-h-0 items-center justify-center py-5 lg:flex lg:flex-none lg:py-0 lg:pb-7 short:hidden ${wide ? 'hidden' : 'flex flex-1'}`}>
            <Cover sermon={sermon} className="aspect-square h-[min(100%,calc(100vw-48px),400px)] w-auto rounded-3xl lg:h-auto lg:w-[min(100%,46vh)] shadow-2xl shadow-black/50" />
          </div>

          <div className={`flex items-center gap-3 ${wide ? 'pt-3 lg:pt-0' : ''}`}>
            {wide && <Cover sermon={sermon} className="h-12 w-12 shrink-0 rounded-xl lg:hidden short:block" />}
            <div className="min-w-0 flex-1">
              <h2 className={`font-semibold leading-snug [text-wrap:balance] ${wide ? 'line-clamp-2 text-base lg:text-xl' : 'line-clamp-3 text-xl'}`}>{sermon.title}</h2>
              <p className="mt-0.5 truncate text-sm text-white/75">
                {sermon.speaker}
                <span className={wide ? 'hidden lg:inline' : ''}>, {formatDisplayDate(sermon.date_preached)}</span>
                {played && <span className="text-[#CBE8B3]"> · {played}</span>}
              </p>
            </div>
            <HeartButton sermon={sermon} className="-mr-2 self-start text-white hover:bg-brand-white/10 aria-pressed:text-[#CBE8B3]" />
          </div>

          <div className="mt-3 lg:mt-5">
            <SeekBar tone="dark" />
          </div>

          <div role="status" className="flex min-h-[32px] items-center justify-center py-1 text-center text-sm">
            {status === 'error' ? (
              <span>Couldn’t reach the audio. Check your connection, then press play.</span>
            ) : passed ? (
              <span className="text-white/90">
                {passed.atEnd ? 'That’s the last part you can play here. ' : ''}
                {whyPassed(passed.parts)}.{' '}
                <button type="button" onClick={dismissPassed} className="min-h-[28px] font-semibold text-[#CBE8B3] underline underline-offset-4">
                  OK
                </button>
              </span>
            ) : resumedFrom ? (
              <span className="text-white/85">
                Continuing from {clock(resumedFrom)}.{' '}
                <button type="button" onClick={startOver} className="min-h-[28px] font-semibold text-[#CBE8B3] underline underline-offset-4">
                  Start over
                </button>
              </span>
            ) : null}
          </div>

          <Transport size="large" />

          <div className="mt-3 flex items-center justify-between lg:mt-5 lg:justify-center lg:gap-6 short:mt-0">
            <SpeedMenu className={tool} align="left" />
            <SleepMenu className={tool} align="center" />
            {hasSubtitles && (
              <button
                type="button"
                aria-pressed={panel === 'subtitles'}
                aria-label="Subtitles"
                title="Subtitles"
                onClick={() => {
                  setSubtitlesOn(panel !== 'subtitles');
                  setShowSeries(false);
                }}
                className={`${tool} ${panel === 'subtitles' ? 'bg-brand-white/15 text-[#CBE8B3]' : ''}`}
              >
                <SubtitlesGlyph />
              </button>
            )}
            <DownloadMenu sermon={sermon} className={tool} align="right" />
            {hasSeries && (
              <button
                type="button"
                aria-pressed={panel === 'series'}
                aria-label="Messages in this series"
                title="Messages in this series"
                onClick={() => setShowSeries(panel !== 'series')}
                className={`${tool} ${panel === 'series' ? 'bg-brand-white/15 text-[#CBE8B3]' : ''}`}
              >
                <ListGlyph />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

