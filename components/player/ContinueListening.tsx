import React, { useMemo } from 'react';
import { playMessage, usePlayer } from '../../services/audioPlayer';
import { resumePoint, useListeningRecords } from '../../services/listeningStore';
import { Sermon, hasStreamableAudio } from '../../services/sermonService';
import { roughly } from '../../utils/time';
import { Cover } from './Cover';
import { PlayGlyph } from './icons';

/** The messages someone has started and not finished, newest first. */
export const ContinueListening: React.FC<{ sermons: Sermon[] }> = ({ sermons }) => {
  const records = useListeningRecords();
  const openId = usePlayer((p) => p.sermon?.id);

  const started = useMemo(
    () =>
      sermons
        .filter((sermon) => {
          const record = records[sermon.id];
          return sermon.id !== openId && hasStreamableAudio(sermon) && record && !record.counted && resumePoint(record) > 0;
        })
        .sort((a, b) => records[b.id].updatedAt - records[a.id].updatedAt)
        .slice(0, 6),
    [sermons, records, openId]
  );
  if (!started.length) return null;

  return (
    <section aria-labelledby="continue-listening">
      <h3 id="continue-listening" className="px-1 pb-2 pt-1 text-sm font-semibold text-brand-dark">
        Continue listening
      </h3>
      <div className="scrollbar-hide -mx-3.5 flex snap-x gap-2.5 overflow-x-auto px-3.5 pb-1 sm:-mx-5 sm:px-5">
        {started.map((sermon) => {
          const { position, duration } = records[sermon.id];
          return (
            <button
              key={sermon.id}
              type="button"
              onClick={() => void playMessage(sermon)}
              aria-label={`Continue ${sermon.title}, ${roughly(duration - position)} left`}
              className={`flex shrink-0 snap-start items-center gap-3 rounded-2xl border border-gray-200/90 bg-white p-2.5 text-left shadow-sm transition-colors hover:border-brand-green/40 cursor-pointer ${
                started.length === 1 ? 'w-full sm:w-96' : 'w-[82%] max-w-[340px]'
              }`}
            >
              <Cover sermon={sermon} className="h-16 w-16 shrink-0 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-brand-dark">{sermon.title}</span>
                <span className="mt-1.5 flex items-center gap-2 text-xs text-brand-neutral">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <span className="block h-full rounded-full bg-brand-primary" style={{ width: `${(position / duration) * 100}%` }} />
                  </span>
                  {roughly(duration - position)} left
                </span>
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
                <PlayGlyph className="h-5 w-5" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
