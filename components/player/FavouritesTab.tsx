import React, { useEffect, useState } from 'react';
import { playMessage, togglePlay, usePlayer } from '../../services/audioPlayer';
import { canDownload, pauseDownload, roomMissingFor, startDownload, useDownloads } from '../../services/downloads';
import { pullFavourites, setFavourite, useFavourites } from '../../services/favourites';
import { playedLabel, resumePoint, useListeningRecord } from '../../services/listeningStore';
import { canPlayNow } from '../../services/series';
import { Sermon, hasStreamableAudio } from '../../services/sermonService';
import { useOnline } from '../../utils/device';
import { fileSize } from '../../utils/fileSize';
import { roughly } from '../../utils/time';
import { Cover } from './Cover';
import { DownloadIcon } from './Download';
import { HeartButton } from './Heart';
import { DownloadGlyph, HeartGlyph, OnDeviceGlyph, PauseGlyph, PlayGlyph } from './icons';

const Row: React.FC<{ sermon: Sermon; onOpen: (sermon: Sermon) => void; onRemove: () => void }> = ({ sermon, onOpen, onRemove }) => {
  const record = useListeningRecord(sermon.id);
  const online = useOnline();
  const playing = usePlayer((p) => p.sermon?.id === sermon.id && (p.status === 'playing' || p.status === 'loading'));
  const inApp = hasStreamableAudio(sermon);
  const playable = canPlayNow(sermon);
  const place = resumePoint(record);
  const duration = sermon.audio_duration_seconds || 0;
  const detail = [
    !inApp ? 'Not in the app yet' : !playable && !online ? 'Needs internet' : place && duration ? `${roughly(duration - place)} left` : duration ? roughly(duration) : '',
    playedLabel(record),
  ].filter(Boolean);

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-gray-200/90 bg-white p-2.5 shadow-2xs">
      <button
        type="button"
        disabled={!playable && !playing}
        onClick={() => (playing ? togglePlay() : void playMessage(sermon))}
        aria-label={`${playing ? 'Pause' : 'Play'} ${sermon.title}`}
        className="relative h-20 w-20 shrink-0 self-start overflow-hidden rounded-xl cursor-pointer disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
      >
        <Cover sermon={sermon} className={`h-full w-full ${playable ? '' : 'opacity-60'}`} />
        {(playable || playing) && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-primary">
              {playing ? <PauseGlyph className="h-5 w-5" /> : <PlayGlyph className="h-5 w-5" />}
            </span>
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(sermon)} className="block w-full pt-1 text-left cursor-pointer">
          <span className="line-clamp-2 text-sm font-semibold leading-snug text-brand-dark">{sermon.title}</span>
        </button>
        <div className="flex items-center">
          <span className="min-w-0 flex-1 text-xs tabular-nums text-brand-neutral">{detail.join(' · ')}</span>
          <DownloadIcon sermon={sermon} className="text-brand-primary hover:bg-brand-nav-active-bg" />
          <HeartButton sermon={sermon} onChange={onRemove} className="-mr-1.5 text-brand-primary hover:bg-brand-nav-active-bg" />
        </div>
      </div>
    </li>
  );
};

/** One button for every favourite that isn't on this device yet, with its size before anything starts. */
const DownloadAll: React.FC<{ favourites: Sermon[] }> = ({ favourites }) => {
  const downloads = useDownloads();
  const [missing, setMissing] = useState(0);
  const possible = favourites.filter((sermon) => canDownload(sermon) || downloads[sermon.id]);
  const here = possible.filter((sermon) => downloads[sermon.id]?.status === 'done');
  const moving = possible.filter((sermon) => ['waiting', 'downloading'].includes(downloads[sermon.id]?.status));
  const left = possible.filter((sermon) => !here.includes(sermon) && !moving.includes(sermon));
  const size = left.reduce((sum, sermon) => sum + (sermon.audio_size_bytes ?? 0) - (downloads[sermon.id]?.received ?? 0), 0);
  const button =
    'inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';

  useEffect(() => setMissing(0), [size]);

  const downloadAll = async () => {
    const short = await roomMissingFor(left);
    setMissing(short);
    if (!short) left.forEach((sermon) => void startDownload(sermon));
  };

  if (!possible.length) return null;
  return (
    <>
      {left.length > 0 && (
        <button type="button" className={`${button} bg-brand-primary text-white hover:bg-[#356600]`} onClick={() => void downloadAll()}>
          <DownloadGlyph className="h-5 w-5" />
          {left.length === possible.length ? 'Download all' : `Download the other ${left.length}`} ({fileSize(size)})
        </button>
      )}
      {moving.length > 0 && (
        <button type="button" className={`${button} text-brand-dark hover:bg-brand-nav-active-bg`} onClick={() => moving.forEach((sermon) => void pauseDownload(sermon.id))}>
          <PauseGlyph className="h-5 w-5" />
          Pause downloads
        </button>
      )}
      {here.length === possible.length && (
        <span className="inline-flex min-h-[44px] items-center gap-2 px-1 text-sm font-semibold text-brand-primary">
          <OnDeviceGlyph className="h-5 w-5" />
          {possible.length === 1 ? 'Plays' : 'All play'} without internet
        </span>
      )}
      {moving.length > 0 && (
        <p role="status" className="w-full px-1 text-[13px] text-brand-neutral">
          Downloading: {here.length} of {possible.length} on this device so far.
        </p>
      )}
      {missing > 0 && (
        <p role="alert" className="w-full rounded-2xl bg-[#FBF3E6] px-4 py-3 text-sm leading-relaxed text-[#6B4410]">
          They don’t all fit on this device: about {fileSize(missing)} more space is needed. You can still download them one by one.
        </p>
      )}
    </>
  );
};

/** The messages this person marked with a heart, on any of their devices. */
export const FavouritesTab: React.FC<{ sermons: Sermon[]; onOpen: (sermon: Sermon) => void }> = ({ sermons, onOpen }) => {
  const { ids, unsent } = useFavourites();
  const downloads = useDownloads();
  const online = useOnline();
  const [removed, setRemoved] = useState<Sermon | null>(null);
  const favourites = ids.flatMap((id) => sermons.find((sermon) => sermon.id === id) ?? downloads[id]?.sermon ?? []);

  useEffect(() => void pullFavourites(), []);

  return (
    <section aria-label="Favourites" className="space-y-3">
      {removed && !ids.includes(removed.id) && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-brand-nav-active-bg py-1 pl-4 pr-1 text-sm text-brand-dark">
          <span className="min-w-0 flex-1 truncate">{removed.title} is off your favourites.</span>
          <button
            type="button"
            className="min-h-[44px] shrink-0 rounded-full px-3 font-semibold text-brand-primary hover:bg-white/60 cursor-pointer"
            onClick={() => setFavourite(removed.id, true)}
          >
            Undo
          </button>
        </p>
      )}
      {favourites.length === 0 ? (
        <div className="rounded-2xl border border-gray-200/90 bg-white px-6 py-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-nav-active-bg text-brand-primary">
            <HeartGlyph className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-brand-dark">No favourites yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-brand-neutral">Tap the heart on a message to keep it here. Your favourites show on every device you sign in to.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="mr-auto px-1 text-sm font-semibold text-brand-dark">{favourites.length === 1 ? '1 message' : `${favourites.length} messages`}</p>
            <DownloadAll favourites={favourites} />
          </div>
          {unsent && !online && <p className="px-1 text-[13px] text-brand-neutral">Your latest changes are on this device. Your other devices get them once you have internet.</p>}
          <ul className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
            {favourites.map((sermon) => (
              <Row key={sermon.id} sermon={sermon} onOpen={onOpen} onRemove={() => setRemoved(sermon)} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
