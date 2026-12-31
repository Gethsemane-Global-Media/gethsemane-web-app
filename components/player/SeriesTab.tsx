import React, { useMemo } from 'react';
import { playSeries, togglePlay, usePlayer } from '../../services/audioPlayer';
import { canDownload, startDownload, useDownloads } from '../../services/downloads';
import { ListeningRecord, playedLabel, resumePoint, useListeningRecords } from '../../services/listeningStore';
import { Sermon, hasStreamableAudio } from '../../services/sermonService';
import { Series, SeriesPart, allSeries, canPlayNow, partLabel, placeInSeries } from '../../services/series';
import { useOnline } from '../../utils/device';
import { fileSize } from '../../utils/fileSize';
import { partTitle } from '../../utils/messageCover';
import { clock, roughly } from '../../utils/time';
import { Cover } from './Cover';
import { DownloadIcon } from './Download';
import { CheckGlyph, DownloadGlyph, PauseGlyph, PlayGlyph } from './icons';

const primary =
  'inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand-primary pl-4 pr-6 text-[15px] font-semibold text-white hover:bg-[#356600] disabled:opacity-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';
const quiet =
  'inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-brand-dark hover:bg-brand-nav-active-bg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary';

type Records = Record<number, ListeningRecord>;

const coverOf = (series: Series): Sermon => series.sermons.find(hasStreamableAudio) ?? series.sermons[0];
const inApp = (series: Series): number => series.sermons.filter(hasStreamableAudio).length;
const ofParts = (count: number): string => (count === 1 ? '1 part' : `${count} parts`);

const availability = (series: Series): string => {
  const ready = inApp(series);
  if (ready === 0) return 'On Telegram for now';
  return ready === series.sermons.length ? 'All in the app' : `${ready} in the app so far`;
};

const useSeriesPlaying = (series: Series): boolean =>
  usePlayer((p) => Boolean(p.seriesPlay && p.sermon?.series?.id === series.id && (p.status === 'playing' || p.status === 'loading')));

const SeriesCard: React.FC<{ series: Series; records: Records; onOpen: () => void }> = ({ series, records, onOpen }) => {
  const heard = series.sermons.filter((sermon) => records[sermon.id]?.played).length;
  const ready = inApp(series);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-full items-center gap-3.5 rounded-2xl border border-gray-200/90 bg-white p-3 text-left shadow-2xs transition-colors hover:border-brand-green/40 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
      >
        <Cover sermon={coverOf(series)} className={`h-[72px] w-[72px] shrink-0 rounded-xl ${ready ? '' : 'opacity-60'}`} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-brand-dark">{series.title}</span>
          <span className="mt-1 block text-[13px] text-brand-neutral">
            {ofParts(series.sermons.length)} · <span className={ready ? 'font-medium text-brand-primary' : ''}>{availability(series)}</span>
          </span>
          {heard > 0 && (
            <span className="mt-1.5 flex items-center gap-2 text-xs text-brand-neutral">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                <span className="block h-full rounded-full bg-brand-primary" style={{ width: `${(heard / series.sermons.length) * 100}%` }} />
              </span>
              {heard} of {series.sermons.length} played
            </span>
          )}
        </span>
      </button>
    </li>
  );
};

const PartRow: React.FC<{ part: SeriesPart; series: Series; record?: ListeningRecord; onOpen: (sermon: Sermon) => void }> = ({ part, series, record, onOpen }) => {
  const { sermon } = part;
  const online = useOnline();
  const playing = usePlayer((p) => p.sermon?.id === sermon?.id && (p.status === 'playing' || p.status === 'loading'));
  const number = <span className="w-14 shrink-0 text-[13px] font-semibold tabular-nums text-brand-neutral">{part.label}</span>;

  if (!sermon) {
    return (
      <li className="flex min-h-[56px] items-center gap-3 px-4 text-sm text-brand-neutral">
        {number}
        <span>Not in the library</span>
      </li>
    );
  }

  const ready = hasStreamableAudio(sermon);
  const playable = canPlayNow(sermon);
  const place = record ? resumePoint(record) : 0;
  const played = record && playedLabel(record);
  const name = partTitle(sermon).replace(new RegExp(`^${partLabel(sermon)}(: |$)`), '') || sermon.title;
  const detail = [
    !ready ? 'Not in the app yet' : !playable && !online ? 'Needs internet' : place ? `Stopped at ${clock(place)}` : roughly(sermon.audio_duration_seconds || 0),
    played,
  ].filter(Boolean);

  return (
    <li className={`flex min-h-[64px] items-center gap-1 pl-4 pr-2 ${playing ? 'bg-brand-nav-active-bg' : ''}`}>
      <button type="button" onClick={() => onOpen(sermon)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left cursor-pointer">
        {number}
        <span className="min-w-0 flex-1">
          <span className={`line-clamp-2 text-sm font-medium leading-snug ${ready ? 'text-brand-dark' : 'text-brand-neutral'}`}>{name === sermon.title && part.label ? sermon.speaker : name}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[13px] text-brand-neutral">
            {record?.played && <CheckGlyph className="h-4 w-4 shrink-0 text-brand-primary" />}
            {detail.join(' · ')}
          </span>
        </span>
      </button>
      {ready ? (
        <>
          <DownloadIcon sermon={sermon} className="text-brand-primary hover:bg-brand-nav-active-bg" />
          <button
            type="button"
            disabled={!playable}
            onClick={() => (playing ? togglePlay() : playSeries(series.sermons, sermon, { fromStart: false }))}
            aria-label={`${playing ? 'Pause' : 'Play the series from'} ${sermon.title}`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white disabled:opacity-40 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            {playing ? <PauseGlyph className="h-5 w-5" /> : <PlayGlyph className="h-5 w-5" />}
          </button>
        </>
      ) : (
        sermon.telegram_audio_url && (
          <a
            href={sermon.telegram_audio_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 text-[13px] font-semibold text-brand-primary hover:bg-brand-nav-active-bg"
          >
            Telegram
          </a>
        )
      )}
    </li>
  );
};

const SeriesPage: React.FC<{ series: Series; records: Records; onOpen: (sermon: Sermon) => void }> = ({ series, records, onOpen }) => {
  const downloads = useDownloads();
  const online = useOnline();
  const playing = useSeriesPlaying(series);
  const paused = usePlayer((p) => Boolean(p.seriesPlay && p.sermon?.series?.id === series.id && p.status === 'paused'));
  const place = useMemo(() => placeInSeries(series.sermons, records), [series, records, online, downloads]);
  const first = series.sermons.find(canPlayNow);
  const ready = inApp(series);
  const missing = series.parts.filter((part) => !part.sermon).length;
  const left = series.sermons.filter((sermon) => canDownload(sermon) && !downloads[sermon.id]);
  const total = series.sermons.reduce((sum, sermon) => sum + (hasStreamableAudio(sermon) ? sermon.audio_duration_seconds || 0 : 0), 0);

  const press = () => {
    if (playing || paused) togglePlay();
    else if (place) playSeries(series.sermons, place.sermon, { fromStart: !place.started });
  };
  const button = playing ? 'Pause' : place?.started ? `Continue${partLabel(place.sermon) ? ` ${partLabel(place.sermon)}` : ''}` : 'Play the series';

  return (
    <section aria-label={series.title} className="space-y-3">
      <div className="flex flex-col items-center gap-5 rounded-2xl border border-gray-200/90 bg-white p-5 text-center shadow-2xs sm:flex-row sm:text-left">
        <Cover sermon={coverOf(series)} className={`h-40 w-40 shrink-0 rounded-2xl ${ready ? '' : 'opacity-60'}`} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold leading-snug text-brand-dark [text-wrap:balance]">{series.title}</h2>
          <p className="mt-1 text-sm text-brand-neutral">
            {ofParts(series.sermons.length)}
            {ready > 0 && `, ${roughly(total)} in the app`}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            <button type="button" className={primary} disabled={!place} onClick={press}>
              {playing ? <PauseGlyph className="h-6 w-6" /> : <PlayGlyph className="h-6 w-6" />}
              {button}
            </button>
            {place?.started && first && (
              <button type="button" className={quiet} onClick={() => playSeries(series.sermons, first, { fromStart: true })}>
                Play from the start
              </button>
            )}
            {left.length > 0 && (
              <button type="button" className={quiet} onClick={() => left.forEach((sermon) => void startDownload(sermon))}>
                <DownloadGlyph className="h-5 w-5" />
                Download {left.length > 1 ? `${left.length} parts` : partLabel(left[0]) || 'it'} ({fileSize(left.reduce((sum, s) => sum + (s.audio_size_bytes ?? 0), 0))})
              </button>
            )}
          </div>
        </div>
      </div>

      {(ready < series.sermons.length || missing > 0) && (
        <p className="rounded-2xl bg-brand-notice px-4 py-3 text-sm leading-relaxed text-brand-notice">
          {ready === 0
            ? 'These messages can’t play in the app yet. Each one opens in Telegram.'
            : ready < series.sermons.length
              ? `${ready} of ${series.sermons.length} parts can play in the app so far. The player goes past the others and tells you which.`
              : 'All the parts we have play in the app.'}
          {missing > 0 && ` ${missing === 1 ? 'One part isn’t' : `${missing} parts aren’t`} in the library.`}
        </p>
      )}

      <ol className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-2xs">
        {series.parts.map((part) => (
          <PartRow key={part.key} part={part} series={series} record={part.sermon && records[part.sermon.id]} onOpen={onOpen} />
        ))}
      </ol>
    </section>
  );
};

/** Every series as a playlist, played from its first part to its last. */
export const SeriesTab: React.FC<{
  sermons: Sermon[];
  openId: number | null;
  onOpenSeries: (id: number) => void;
  onOpenMessage: (sermon: Sermon) => void;
}> = ({ sermons, openId, onOpenSeries, onOpenMessage }) => {
  const records = useListeningRecords();
  const series = useMemo(() => allSeries(sermons), [sermons]);
  const open = series.find((one) => one.id === openId);
  if (open) return <SeriesPage series={open} records={records} onOpen={onOpenMessage} />;

  const groups: [string, Series[]][] = [
    ['Play in the app', series.filter((one) => inApp(one) > 0)],
    ['On Telegram for now', series.filter((one) => inApp(one) === 0)],
  ];
  return (
    <div className="space-y-5">
      {groups
        .filter(([, list]) => list.length)
        .map(([title, list]) => (
          <section key={title} aria-label={title}>
            <h3 className="px-1 pb-2 text-sm font-semibold text-brand-dark">{title}</h3>
            <ul className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 xl:grid-cols-3">
              {list.map((one) => (
                <SeriesCard key={one.id} series={one} records={records} onOpen={() => onOpenSeries(one.id)} />
              ))}
            </ul>
          </section>
        ))}
      {!series.length && <p className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-brand-neutral">The series show here once the library has loaded.</p>}
    </div>
  );
};
