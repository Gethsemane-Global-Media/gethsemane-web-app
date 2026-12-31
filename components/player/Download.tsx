import React from 'react';
import {
  Download,
  canDownload,
  pauseDownload,
  removeDownload,
  saveAsFile,
  startDownload,
  useDownload,
} from '../../services/downloads';
import { Sermon, hasStreamableAudio } from '../../services/sermonService';
import { fileSize } from '../../utils/fileSize';
import { Menu } from './Menu';
import { DownloadGlyph, FileGlyph, OnDeviceGlyph, ProgressGlyph } from './icons';

const isMoving = (item?: Download): boolean => item?.status === 'waiting' || item?.status === 'downloading';
const share = (item: Download): number => (item.size ? item.received / item.size : 0);

/** What is happening with a download, in words. */
export const downloadState = (item: Download): string => {
  const soFar = `${fileSize(item.received)} of ${fileSize(item.size)}`;
  if (item.status === 'done') return `Downloaded, ${fileSize(item.size)}`;
  if (item.problem === 'space') return 'Not enough space on this device';
  if (item.problem === 'file') return 'The file couldn’t be downloaded';
  if (item.status === 'paused') return `Paused at ${soFar}`;
  if (item.problem === 'connection' || !navigator.onLine) return `Waiting for internet, ${soFar}`;
  return item.status === 'waiting' ? 'Waiting its turn' : soFar;
};

/** One small button for a message in a list: download, stop, or see that it is here. */
export const DownloadIcon: React.FC<{ sermon: Sermon; className?: string }> = ({ sermon, className = '' }) => {
  const item = useDownload(sermon.id);
  if (!canDownload(sermon) && !item) return null;
  const moving = isMoving(item);
  const label = moving ? `Pause the download of ${sermon.title}` : `Download ${sermon.title}, ${fileSize(sermon.audio_size_bytes ?? 0)}`;
  if (item?.status === 'done') {
    return (
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${className}`} role="img" aria-label="Downloaded" title="Downloaded: plays without internet">
        <OnDeviceGlyph className="h-[22px] w-[22px]" />
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      title={item ? downloadState(item) : `Download, ${fileSize(sermon.audio_size_bytes ?? 0)}`}
      onClick={(event) => {
        event.stopPropagation();
        if (moving) void pauseDownload(sermon.id);
        else void startDownload(sermon);
      }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-current ${className}`}
    >
      {item ? <ProgressGlyph part={share(item)} moving={moving} className="h-[22px] w-[22px]" /> : <DownloadGlyph className="h-[22px] w-[22px]" />}
    </button>
  );
};

/** Download and Save as file on a message's own page. */
export const DownloadRow: React.FC<{ sermon: Sermon }> = ({ sermon }) => {
  const item = useDownload(sermon.id);
  const moving = isMoving(item);
  const button =
    'inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-white hover:bg-brand-white/10 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

  return (
    <div className="mt-4 border-t border-white/15 pt-3">
      <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 sm:-ml-3.5 sm:justify-start">
        {item?.status === 'done' ? (
          <>
            <span className="inline-flex min-h-[44px] items-center gap-2 px-3.5 text-sm font-semibold text-[#CBE8B3]" style={{ '--glyph-hole': '#1A290D' } as React.CSSProperties}>
              <OnDeviceGlyph className="h-5 w-5" />
              Plays without internet
            </span>
            <button type="button" className={button} onClick={() => void removeDownload(sermon.id)}>
              Remove
            </button>
          </>
        ) : (
          canDownload(sermon) && (
            <button type="button" className={button} onClick={() => void (moving ? pauseDownload(sermon.id) : startDownload(sermon))}>
              {item ? <ProgressGlyph part={share(item)} moving={moving} className="h-5 w-5" /> : <DownloadGlyph className="h-5 w-5" />}
              {!item ? `Download (${fileSize(sermon.audio_size_bytes ?? 0)})` : moving ? 'Pause download' : 'Continue download'}
            </button>
          )
        )}
        {(item?.status === 'done' || sermon.audio_download_url) && (
          <button type="button" className={button} onClick={() => void saveAsFile(sermon)}>
            <FileGlyph className="h-5 w-5" />
            Save as file
          </button>
        )}
      </div>
      {item && item.status !== 'done' && (
        <p role="status" className="px-3.5 text-[13px] tabular-nums text-white/80 sm:px-0">
          {downloadState(item)}
        </p>
      )}
    </div>
  );
};

/** The same two choices inside the full player. */
export const DownloadMenu: React.FC<{ sermon: Sermon; className: string; align?: 'left' | 'center' | 'right' }> = ({ sermon, className, align }) => {
  const item = useDownload(sermon.id);
  if (!hasStreamableAudio(sermon)) return null;
  const moving = isMoving(item);
  const done = item?.status === 'done';
  return (
    <Menu
      label={done ? 'Downloaded' : item ? `Download: ${downloadState(item)}` : 'Download'}
      title={item ? downloadState(item) : 'Keep this message'}
      align={align}
      className={`${className} ${done ? 'text-[#CBE8B3]' : ''}`}
      button={
        done ? (
          <span style={{ '--glyph-hole': '#17240B' } as React.CSSProperties}>
            <OnDeviceGlyph />
          </span>
        ) : item ? (
          <ProgressGlyph part={share(item)} moving={moving} />
        ) : (
          <DownloadGlyph />
        )
      }
      items={[
        ...(done
          ? [{ label: 'Remove from this device', onSelect: () => void removeDownload(sermon.id) }]
          : moving
            ? [{ label: 'Pause download', onSelect: () => void pauseDownload(sermon.id) }]
            : canDownload(sermon)
              ? [{ label: item ? 'Continue download' : `Download in the app, ${fileSize(sermon.audio_size_bytes ?? 0)}`, onSelect: () => void startDownload(sermon) }]
              : []),
        { label: 'Save as file', onSelect: () => void saveAsFile(sermon) },
      ]}
    />
  );
};
