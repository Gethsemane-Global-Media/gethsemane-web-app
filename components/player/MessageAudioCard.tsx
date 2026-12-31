import React from 'react';
import { playMessage, setExpanded, togglePlay, usePlayer } from '../../services/audioPlayer';
import { playedLabel, resumePoint, useListeningRecord } from '../../services/listeningStore';
import { Sermon, displayDuration } from '../../services/sermonService';
import { useSubtitles } from '../../services/subtitleService';
import { clock, roughly } from '../../utils/time';
import { TelegramIcon } from '../icons/SocialIcons';
import { Cover } from './Cover';
import { DownloadRow } from './Download';
import { PauseGlyph, PlayGlyph, Spinner, SubtitlesGlyph } from './icons';

/** The audio on a message's own page: its cover, where the listener is, and one button to play. */
export const MessageAudioCard: React.FC<{ sermon: Sermon }> = ({ sermon }) => {
  const record = useListeningRecord(sermon.id);
  const status = usePlayer((p) => (p.sermon?.id === sermon.id ? p.status : null));
  const live = usePlayer((p) => (p.sermon?.id === sermon.id ? Math.floor(p.position) : null));
  const hasSubtitles = useSubtitles(sermon).length > 0;

  const duration = sermon.audio_duration_seconds || record.duration;
  const place = live ?? resumePoint(record);
  const active = status === 'playing' || status === 'loading';
  const label = playedLabel(record);
  const button = active ? 'Pause' : place > 0 ? 'Continue' : record.played ? 'Play again' : 'Play';

  const press = () => {
    if (status && status !== 'error') togglePlay();
    else void playMessage(sermon);
  };

  return (
    <div className="relative overflow-hidden bg-[#1A290D] px-5 py-6 text-white sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30" aria-hidden="true">
        <Cover sermon={sermon} className="h-full w-full scale-125 blur-3xl" />
      </div>
      <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
        <Cover sermon={sermon} className="aspect-square w-48 shrink-0 rounded-2xl shadow-xl shadow-black/40 sm:w-52 lg:w-60" />
        <div className="w-full min-w-0 text-center sm:text-left">
          <p className="text-sm text-white/80">
            {place > 0 && duration ? `${roughly(duration - place)} left of ${roughly(duration)}` : duration ? roughly(duration) : displayDuration(sermon)}
            {label && <span className="text-[#CBE8B3]"> · {label}</span>}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-white/20" aria-hidden="true">
            <div className="h-full rounded-full bg-[#B9DB9D]" style={{ width: `${duration ? (place / duration) * 100 : 0}%` }} />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <button
              type="button"
              onClick={press}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#F9FFF5] pl-4 pr-6 text-[15px] font-semibold text-[#1B2A0E] transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
            >
              {status === 'loading' ? <Spinner className="h-5 w-5" /> : active ? <PauseGlyph className="h-6 w-6" /> : <PlayGlyph className="h-6 w-6" />}
              {button}
              {!active && place > 0 && <span className="font-medium tabular-nums text-[#4C5B3E]">{clock(place)}</span>}
            </button>
            {!active && place > 0 && (
              <button
                type="button"
                onClick={() => void playMessage(sermon, 0)}
                className="min-h-[48px] rounded-full px-4 text-sm font-semibold text-white/90 hover:bg-brand-white/10 cursor-pointer"
              >
                Start over
              </button>
            )}
            {status && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-white/90 hover:bg-brand-white/10 cursor-pointer"
              >
                {hasSubtitles && <SubtitlesGlyph className="h-5 w-5" />}
                {hasSubtitles ? 'Read along' : 'Open player'}
              </button>
            )}
          </div>
          {status === 'error' && <p className="mt-3 text-sm">Couldn’t reach the audio. Check your connection and try again.</p>}
          <DownloadRow sermon={sermon} />
          {sermon.telegram_audio_url && (
            <a
              href={sermon.telegram_audio_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-white hover:bg-brand-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white sm:-ml-3.5"
            >
              <TelegramIcon className="h-5 w-5" />
              Open in Telegram
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
