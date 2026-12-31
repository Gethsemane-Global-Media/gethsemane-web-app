import React, { useState, useEffect, useMemo } from 'react';
import {
  getSermons,
  getSermonSeries,
  LIBRARY_CACHE_KEY,
  SERIES_CACHE_KEY,
  Sermon,
  SermonSeries,
  hasStreamableAudio,
} from '../services/sermonService';
import { playMessage, togglePlay, usePlayer } from '../services/audioPlayer';
import { playedLabel, pullProgress, resumePoint, setPlayed, useListeningRecords } from '../services/listeningStore';
import { getYouTubeThumbnail, getYouTubeVideoId } from '../utils/mediaUtils';
import { formatDisplayDate } from '../utils/dateUtils';
import { useAuth } from '../context/AuthContext';
import { ContinueListening } from './player/ContinueListening';
import { Cover } from './player/Cover';
import { DownloadIcon } from './player/Download';
import { DownloadsTab } from './player/DownloadsTab';
import { FavouritesTab } from './player/FavouritesTab';
import { HeartButton } from './player/Heart';
import { SeriesTab } from './player/SeriesTab';
import { PauseGlyph, PlayGlyph } from './player/icons';
import { anyDownloaded, downloadsReady, refreshDownloaded, useDownloads } from '../services/downloads';
import { useOnline } from '../utils/device';
import { RevealHeader } from './RevealHeader';

interface Props {
  onNavigateToTracker?: () => void;
  onSelectSermon: (sermon: Sermon) => void;
}

const SWR_SERMONS_CACHE_KEY = LIBRARY_CACHE_KEY;
const SWR_SERIES_CACHE_KEY = SERIES_CACHE_KEY;

type Tab = 'messages' | 'series' | 'favourites' | 'downloads';
interface Place {
  tab: Tab;
  seriesId: number | null;
}

/** Which part of this page is open lives in the address, so the browser's Back button works. */
const placeFromAddress = (): Place => {
  const query = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const tab = query.get('tab');
  return {
    tab: tab === 'series' || tab === 'favourites' || tab === 'downloads' ? tab : 'messages',
    seriesId: tab === 'series' ? Number(query.get('id')) || null : null,
  };
};
const addressOf = ({ tab, seriesId }: Place): string =>
  tab === 'messages' ? '#/sermons' : `#/sermons?tab=${tab}${seriesId ? `&id=${seriesId}` : ''}`;

/** Where to return to after looking at one message. */
let cameFrom: Place | null = null;

export const SermonLibraryPage: React.FC<Props> = ({ onNavigateToTracker, onSelectSermon }) => {
  const { user } = useAuth();
  const online = useOnline();
  const downloads = useDownloads();
  const downloadCount = Object.keys(downloads).length;

  const [place, setPlace] = useState<Place>(() => {
    const back = cameFrom;
    cameFrom = null;
    if (!back || window.location.hash.includes('?')) return placeFromAddress();
    window.history.replaceState(null, '', addressOf(back));
    return back;
  });

  useEffect(() => {
    const read = () => window.location.hash.startsWith('#/sermons') && setPlace(placeFromAddress());
    window.addEventListener('popstate', read);
    window.addEventListener('gethsemane:navigated', read);
    // Without internet, the messages on this device are what people come for.
    if (!navigator.onLine && !window.location.hash.includes('?')) {
      void downloadsReady.then(() => {
        if (anyDownloaded()) goTo({ tab: 'downloads', seriesId: null }, true);
      });
    }
    return () => {
      window.removeEventListener('popstate', read);
      window.removeEventListener('gethsemane:navigated', read);
    };
  }, []);

  const goTo = (next: Place, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', addressOf(next));
    setPlace(next);
    window.scrollTo(0, 0);
  };

  const openMessage = (sermon: Sermon) => {
    cameFrom = place;
    onSelectSermon(sermon);
    window.scrollTo(0, 0);
  };

  // Stale-While-Revalidate: Instant hydrate from localStorage
  const [sermons, setSermons] = useState<Sermon[]>(() => {
    try {
      const cached = localStorage.getItem(SWR_SERMONS_CACHE_KEY);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [seriesList, setSeriesList] = useState<SermonSeries[]>(() => {
    try {
      const cached = localStorage.getItem(SWR_SERIES_CACHE_KEY);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const records = useListeningRecords();
  const playingId = usePlayer((p) => (p.status === 'playing' || p.status === 'loading' ? p.sermon?.id : undefined));

  const [loading, setLoading] = useState(sermons.length === 0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeries, setSelectedSeries] = useState<string>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'unread' | 'listened' | 'video' | 'audio'>('all');

  const activeUserId = user?.id ?? user?.userId;

  useEffect(() => {
    const fetchData = async () => {
      try {
        void pullProgress();
        const [sermonRes, seriesRes] = await Promise.all([
          getSermons({ per_page: 500 }),
          getSermonSeries(),
        ]);

        const incomingSermons = sermonRes.data || [];
        setSermons(incomingSermons);
        if (navigator.onLine) void refreshDownloaded(incomingSermons);
        setSeriesList(seriesRes || []);

        // Persist to local SWR cache
        try {
          localStorage.setItem(SWR_SERMONS_CACHE_KEY, JSON.stringify(incomingSermons));
          localStorage.setItem(SWR_SERIES_CACHE_KEY, JSON.stringify(seriesRes || []));
        } catch {
          // ignore localStorage quota errors
        }
      } catch (err) {
        console.error('Failed to fetch sermons:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeUserId]);

  const handleToggleListened = async (sermonId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await setPlayed(sermonId, !records[sermonId]?.played);
  };

  // Unified series options from backend + current loaded sermons
  const availableSeriesOptions = useMemo(() => {
    const map = new Map<string, string>(); // value -> label
    seriesList.forEach((s) => {
      if (s.id && s.title) {
        map.set(s.id.toString(), s.title);
      }
    });
    sermons.forEach((sermon) => {
      if (sermon.series && sermon.series.id && sermon.series.title) {
        map.set(sermon.series.id.toString(), sermon.series.title);
      } else if (sermon.sermon_series_id && sermon.series?.title) {
        map.set(sermon.sermon_series_id.toString(), sermon.series.title);
      }
    });
    return Array.from(map.entries()).map(([val, label]) => ({ value: val, label }));
  }, [seriesList, sermons]);

  const filteredSermons = useMemo(() => {
    return sermons.filter((sermon) => {
      const matchesSearch =
        searchQuery === '' ||
        sermon.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sermon.speaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (sermon.sermon_notes && sermon.sermon_notes.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesSeries =
        selectedSeries === 'all' ||
        (sermon.sermon_series_id && sermon.sermon_series_id.toString() === selectedSeries) ||
        (sermon.series?.id && sermon.series.id.toString() === selectedSeries) ||
        (sermon.series?.title && sermon.series.title.toLowerCase() === selectedSeries.toLowerCase());

      const isCompleted = Boolean(records[sermon.id]?.played);

      let matchesMedia = true;
      if (mediaFilter === 'video') {
        matchesMedia = sermon.has_video || Boolean(sermon.youtube_video_url);
      } else if (mediaFilter === 'audio') {
        matchesMedia = sermon.has_audio || Boolean(sermon.audio_url) || Boolean(sermon.telegram_audio_url);
      } else if (mediaFilter === 'listened') {
        matchesMedia = isCompleted;
      } else if (mediaFilter === 'unread') {
        matchesMedia = !isCompleted;
      }

      return matchesSearch && matchesSeries && matchesMedia;
    });
  }, [sermons, searchQuery, selectedSeries, mediaFilter, records]);

  const completedCount = useMemo(() => {
    return sermons.filter((sermon) => records[sermon.id]?.played).length;
  }, [sermons, records]);

  return (
    <div className="min-h-screen px-3.5 sm:px-5 pt-3 pb-32 space-y-3 max-w-full overflow-x-clip lg:pb-12">
      {/* Compact Top Banner */}
      <div className="rounded-2xl bg-brand-dark p-4 sm:p-5 text-white shadow-xs flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block rounded-full bg-brand-green/25 px-2.5 py-0.5 text-[10px] font-bold text-brand-green">
              GKNI Media Archive
            </span>
            {completedCount > 0 && (
              <span className="inline-block rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                ✓ {completedCount} played
              </span>
            )}
          </div>
          <h2 className="mt-1 text-base sm:text-lg font-black tracking-tight">Church Message Library</h2>
          <p className="text-[11px] text-neutral-300">
            {sermons.length > 0 ? `${sermons.length} apostolic teachings & archives` : 'Apostolic teachings & archives'}
          </p>
        </div>

        {onNavigateToTracker && (
          <button
            onClick={onNavigateToTracker}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-white/10 hover:bg-brand-white/20 text-white text-[11px] font-bold backdrop-blur-md transition-all shrink-0 cursor-pointer shadow-xs"
          >
            <svg className="w-3.5 h-3.5 text-brand-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span>Tracker</span>
          </button>
        )}
      </div>

      {!online && (
        <p role="status" className="rounded-2xl bg-brand-notice px-4 py-3 text-sm text-brand-notice">
          You’re offline. {downloadCount ? 'Your downloads still play.' : 'Messages play again once you have internet.'}
        </p>
      )}

      {/* Messages, series, favourites and downloads */}
      <RevealHeader className="top-2" backdrop="-inset-x-3.5 -inset-y-2 bg-brand-bg sm:-inset-x-5">
        <div role="tablist" aria-label="Library" className="flex gap-1 rounded-2xl bg-brand-nav-active-bg p-1">
          {(
            [
              ['messages', 'Messages'],
              ['series', 'Series'],
              ['favourites', 'Favourites'],
              ['downloads', 'Downloads'],
            ] as [Tab, string][]
          ).map(([tab, name]) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={place.tab === tab}
              onClick={() => goTo({ tab, seriesId: null })}
              className={`min-h-[44px] flex-auto rounded-xl px-0.5 text-[13px] font-semibold min-[400px]:px-1 min-[400px]:text-sm transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${
                place.tab === tab ? 'bg-white dark:bg-gray-300 text-brand-primary shadow-2xs' : 'text-brand-dark hover:bg-white/50'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </RevealHeader>

      {place.tab === 'series' && (
        <>
          {place.seriesId !== null && (
            <button
              type="button"
              onClick={() => goTo({ tab: 'series', seriesId: null })}
              className="-my-1 inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-sm font-semibold text-brand-dark hover:bg-gray-100 cursor-pointer"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
              </svg>
              All series
            </button>
          )}
          <SeriesTab sermons={sermons} openId={place.seriesId} onOpenSeries={(seriesId) => goTo({ tab: 'series', seriesId })} onOpenMessage={openMessage} />
        </>
      )}
      {place.tab === 'favourites' && <FavouritesTab sermons={sermons} onOpen={openMessage} />}
      {place.tab === 'downloads' && <DownloadsTab onOpen={openMessage} />}

      {place.tab === 'messages' && (
      <>
      <ContinueListening sermons={sermons} />

      {/* Compact Search and Filter Bar */}
      <div className="rounded-2xl bg-white p-3 border border-gray-200/90 shadow-2xs space-y-2.5">
        {/* Search Input */}
        <div className="relative">
          <svg
            className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            aria-label="Search messages, ministers, or scriptures"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl bg-brand-bg pl-9 pr-3.5 py-2 text-xs text-brand-dark focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-green/40 border border-gray-200/80"
          />
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs scrollbar-hide">
          <button
            onClick={() => setMediaFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer text-[11px] ${
              mediaFilter === 'all'
                ? 'bg-brand-dark text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            All ({sermons.length})
          </button>
          <button
            onClick={() => setMediaFilter('unread')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer text-[11px] ${
              mediaFilter === 'unread'
                ? 'bg-brand-dark text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            Not played
          </button>
          <button
            onClick={() => setMediaFilter('listened')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer text-[11px] ${
              mediaFilter === 'listened'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            ✓ Played ({completedCount})
          </button>
          <button
            onClick={() => setMediaFilter('video')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer text-[11px] ${
              mediaFilter === 'video'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            Video
          </button>
          <button
            onClick={() => setMediaFilter('audio')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer text-[11px] ${
              mediaFilter === 'audio'
                ? 'bg-brand-dark text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            Audio
          </button>

          {availableSeriesOptions.length > 0 && (
            <select
              value={selectedSeries}
              onChange={(e) => setSelectedSeries(e.target.value)}
              aria-label="Filter sermons by series"
              className="px-2.5 py-1 rounded-lg font-semibold bg-gray-100 text-brand-secondary hover:text-brand-dark border-0 text-[11px] cursor-pointer shrink-0"
            >
              <option value="all">All Series ({availableSeriesOptions.length})</option>
              {availableSeriesOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Compact Sermon Cards List (High Information Density) */}
      {loading && sermons.length === 0 ? (
        <div className="py-10 text-center text-xs text-brand-secondary">
          <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-green border-t-transparent mb-2"></div>
          <p>Loading {sermons.length || ''} message archive...</p>
        </div>
      ) : filteredSermons.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center text-xs text-brand-secondary border border-gray-200 shadow-2xs">
          No sermons found matching your filter criteria.
        </div>
      ) : (
        <div className="space-y-2.5 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4">
          {filteredSermons.map((sermon) => {
            const hasPlayableVideo = Boolean(sermon.youtube_video_url && getYouTubeVideoId(sermon.youtube_video_url));
            const thumbnail = sermon.thumbnail_url || (sermon.youtube_video_url ? getYouTubeThumbnail(sermon.youtube_video_url) : null);
            const record = records[sermon.id];
            const isCompleted = Boolean(record?.played);
            const stoppedAt = record ? resumePoint(record) : 0;
            const inApp = hasStreamableAudio(sermon);
            const isPlaying = playingId === sermon.id;

            return (
              <div
                key={sermon.id}
                onClick={() => openMessage(sermon)}
                className={`group relative flex flex-col justify-between rounded-2xl bg-white p-3 border transition-all cursor-pointer overflow-hidden ${
                  isCompleted
                    ? 'border-emerald-200/90 bg-emerald-50/20 shadow-2xs hover:border-emerald-400'
                    : 'border-gray-200/90 shadow-2xs hover:shadow-xs hover:border-brand-green/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Compact 16:9 Thumbnail */}
                  <div className="relative w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden bg-neutral-900 shrink-0 shadow-2xs flex items-center justify-center border border-gray-200/60">
                    {inApp ? (
                      <Cover sermon={sermon} className="h-full w-full" />
                    ) : thumbnail ? (
                      <img
                        src={thumbnail}
                        alt={sermon.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-neutral-900 to-brand-dark text-brand-green">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                        </svg>
                      </div>
                    )}
                    {inApp && (
                      <button
                        type="button"
                        aria-label={`${isPlaying ? 'Pause' : stoppedAt ? 'Continue' : 'Play'} ${sermon.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isPlaying) togglePlay();
                          else void playMessage(sermon);
                        }}
                        className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-primary shadow-md">
                          {isPlaying ? <PauseGlyph className="h-5 w-5" /> : <PlayGlyph className="h-5 w-5" />}
                        </span>
                      </button>
                    )}
                    {!inApp && hasPlayableVideo && (
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <div className="w-5 h-5 rounded-full bg-rose-600/90 flex items-center justify-center text-white shadow-2xs">
                          <svg className="w-2.5 h-2.5 fill-current ml-0.5" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sermon Details */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[9.5px] font-extrabold text-brand-green truncate max-w-[140px]">
                        {sermon.service_type}
                      </span>
                      {sermon.series && (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[9.5px] font-medium text-brand-secondary truncate max-w-[110px]">
                          {sermon.series.title}
                        </span>
                      )}
                      {isCompleted && (
                        <span className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 text-[9.5px] font-bold inline-flex items-center gap-0.5">
                          <svg className="w-2.5 h-2.5 text-emerald-700" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          {playedLabel(record!)}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs font-bold text-brand-dark leading-tight line-clamp-2 group-hover:text-brand-green transition-colors">
                      {sermon.title}
                    </h3>

                    <p className="text-[11px] text-brand-secondary truncate">
                      {sermon.speaker}
                    </p>
                  </div>
                  <HeartButton sermon={sermon} className="-ml-3 -mr-2 -mt-2 self-start text-brand-primary hover:bg-brand-nav-active-bg" />
                </div>

                {stoppedAt > 0 && record && (
                  <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-gray-100" role="img" aria-label={`${Math.round((stoppedAt / record.duration) * 100)}% played`}>
                    <div className="h-full rounded-full bg-brand-primary" style={{ width: `${(stoppedAt / record.duration) * 100}%` }} />
                  </div>
                )}

                <div className="pt-2 mt-2 border-t border-gray-100/90 flex items-center justify-between text-[10px] text-gray-400">
                  <span>{formatDisplayDate(sermon.date_preached) || `${sermon.month || ''} ${sermon.year || ''}`}</span>
                  
                  <div className="flex items-center gap-1.5">
                    {hasPlayableVideo && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-100 font-bold text-[9.5px]">
                        Video
                      </span>
                    )}
                    {sermon.has_audio && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100 font-bold text-[9.5px]">
                        Audio
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleToggleListened(sermon.id, e)}
                      className={`px-2 py-0.5 rounded-lg border text-[9.5px] font-bold transition-all cursor-pointer ${
                        isCompleted
                          ? 'bg-white border-gray-200 text-gray-400 hover:text-red-500 hover:border-red-200'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {isCompleted ? 'Unmark' : 'Mark as played'}
                    </button>
                    <DownloadIcon sermon={sermon} className="-my-3 -ml-1 -mr-2.5 text-brand-primary hover:bg-brand-nav-active-bg" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}
    </div>
  );
};
