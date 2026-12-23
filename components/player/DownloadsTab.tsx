import React, { useState } from 'react';
import { playMessage, togglePlay, usePlayer } from '../../services/audioPlayer';
import { Download, pauseDownload, removeDownload, saveAsFile, startDownload, useDownloads } from '../../services/downloads';
import { resumePoint, useListeningRecords } from '../../services/listeningStore';
import type { Sermon } from '../../services/sermonService';
import { isAppleTouch, isInstalled } from '../../utils/device';
import { fileSize } from '../../utils/fileSize';
import { roughly } from '../../utils/time';
import { Cover } from './Cover';
import { downloadState } from './Download';
import { BinGlyph, DownloadGlyph, FileGlyph, PauseGlyph, PlayGlyph, ProgressGlyph } from './icons';

const tool =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-dark hover:bg-brand-nav-active-bg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary';

const Row: React.FC<{ item: Download; onOpen: (sermon: Sermon) => void }> = ({ item, onOpen }) => {
  const { sermon } = item;
  const records = useListeningRecords();
  const playing = usePlayer((p) => p.sermon?.id === sermon.id && (p.status === 'playing' || p.status === 'loading'));
  const done = item.status === 'done';
  const moving = item.status === 'waiting' || item.status === 'downloading';
  const place = records[sermon.id] ? resumePoint(records[sermon.id]) : 0;
  const duration = sermon.audio_duration_seconds || 0;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-gray-200/90 bg-white p-2.5 shadow-2xs">
      <div className="flex min-w-[220px] flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => (!done ? moving ? void pauseDownload(item.id) : void startDownload(sermon) : playing ? togglePlay() : void playMessage(sermon))}
          aria-label={`${!done ? (moving ? 'Pause the download of' : 'Continue the download of') : playing ? 'Pause' : 'Play'} ${sermon.title}`}
          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
        >
          <Cover sermon={sermon} className="h-full w-full" />
          <span className={`absolute inset-0 flex items-center justify-center ${done ? 'bg-black/20' : 'bg-black/55 text-white'}`}>
            {done ? (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-primary">
                {playing ? <PauseGlyph className="h-5 w-5" /> : <PlayGlyph className="h-5 w-5" />}
              </span>
            ) : (
              <ProgressGlyph part={item.size ? item.received / item.size : 0} moving={moving} className="h-9 w-9" />
            )}
          </span>
        </button>
        <button type="button" onClick={() => onOpen(sermon)} className="min-w-0 flex-1 py-1 text-left cursor-pointer">
          <span className="line-clamp-3 text-sm font-semibold leading-snug text-brand-dark">{sermon.title}</span>
          <span className="mt-0.5 block text-xs tabular-nums text-brand-neutral">
            {done ? [fileSize(item.size), place && duration ? `${roughly(duration - place)} left` : roughly(duration)].join(' · ') : downloadState(item)}
          </span>
        </button>
      </div>
      <div className="ml-auto flex">
        {done && (
          <button type="button" className={tool} onClick={() => void saveAsFile(sermon)} aria-label={`Save ${sermon.title} as a file`} title="Save as file">
            <FileGlyph className="h-5 w-5" />
          </button>
        )}
        <button type="button" className={tool} onClick={() => void removeDownload(item.id)} aria-label={`Remove ${sermon.title} from this device`} title="Remove from this device">
          <BinGlyph className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
};

/** Everything kept on this device. */
export const DownloadsTab: React.FC<{ onOpen: (sermon: Sermon) => void }> = ({ onOpen }) => {
  const items = Object.values(useDownloads()).sort((a, b) => b.addedAt - a.addedAt);
  const [asking, setAsking] = useState(false);
  const used = items.reduce((sum, item) => sum + item.received, 0);

  return (
    <section aria-label="Downloads" className="space-y-3">
      {items.length === 0 ? (
        <div className="rounded-2xl border border-gray-200/90 bg-white px-6 py-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-nav-active-bg text-brand-primary">
            <DownloadGlyph className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-base font-semibold text-brand-dark">No downloads yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-brand-neutral">
            Tap the download arrow on a message while you have internet. It then plays here without any.
          </p>
        </div>
      ) : (
        <>
          <div className="flex min-h-[44px] items-center justify-between gap-3 px-1">
            <p className="text-sm text-brand-neutral">
              <span className="font-semibold text-brand-dark">{items.length === 1 ? '1 message' : `${items.length} messages`}</span>, {fileSize(used)} on this device
            </p>
            {asking ? (
              <span className="flex items-center gap-1 text-sm font-semibold">
                <button
                  type="button"
                  className="min-h-[44px] rounded-full px-3 text-rose-700 hover:bg-rose-50 cursor-pointer"
                  onClick={() => {
                    items.forEach((item) => void removeDownload(item.id));
                    setAsking(false);
                  }}
                >
                  Remove all
                </button>
                <button type="button" className="min-h-[44px] rounded-full px-3 text-brand-dark hover:bg-gray-100 cursor-pointer" onClick={() => setAsking(false)}>
                  Keep them
                </button>
              </span>
            ) : (
              items.length > 1 && (
                <button type="button" className="min-h-[44px] rounded-full px-3 text-sm font-semibold text-brand-dark hover:bg-gray-100 cursor-pointer" onClick={() => setAsking(true)}>
                  Remove all…
                </button>
              )
            )}
          </div>
          <ul className="space-y-2.5 xl:grid xl:grid-cols-2 xl:gap-3 xl:space-y-0">
            {items.map((item) => (
              <Row key={item.id} item={item} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
      {!isInstalled() && (
        <p className="px-1 text-[13px] leading-relaxed text-brand-neutral">
          {isAppleTouch()
            ? 'On iPhone, add Gethsemane to your Home Screen first and download from there. Safari can clear downloads after a week without a visit.'
            : 'Add Gethsemane to your home screen to open it like an app, and to make it less likely that your browser clears downloads.'}
        </p>
      )}
    </section>
  );
};
