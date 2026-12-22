import React, { useState, useEffect, useMemo } from 'react';
import { UserProfile, getFirstName } from '../hooks/useUserProfile';
import { Plan } from '../types';
import { BIBLE_CHAPTERS } from '../data/bibleBooks';
import { CalendarIcon } from './icons/CalendarIcon';
import { RefreshIcon } from './icons/RefreshIcon';
import { TelegramIcon, YouTubeIcon, FacebookIcon, InstagramIcon } from './icons/SocialIcons';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { formatDisplayDate } from '../utils/dateUtils';
import { getApiBaseUrl } from '../utils/apiConfig';

interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  badge_text?: string;
  action_url?: string;
  target_scope?: string;
  published_at: string;
}

interface LiveStreamInfo {
  video_id: string;
  title: string;
  content?: string;
  video_url: string;
  channel_id?: string;
  started_at?: string;
}

interface HomePageProps {
  userProfile: UserProfile;
  activePlan: Plan | null;
  isDailyTaskCompleted: boolean;
  onNavigateToPlan: () => void;
  onContinueReading: (book: string, chapters: string) => void;
  onNavigateToAnnouncements?: () => void;
  onNavigateToDiscipleship?: () => void;
  onNavigateToGiving?: () => void;
  onNavigateToBible?: () => void;
  onNavigateToSermons?: () => void;
}

const generateReadingSchedule = (plan: Plan): string[] => {
    const schedule: string[] = [];
    if (!plan.details.books) return [];
    let currentChapter = 1, currentBookIndex = 0, chaptersReadInDay = 0, dailyReading = '';
    while (currentBookIndex < plan.details.books.length) {
        const bookName = plan.details.books[currentBookIndex];
        const totalChapters = BIBLE_CHAPTERS[bookName] || 0;
        if (currentChapter > totalChapters) {
            currentBookIndex++; currentChapter = 1; continue;
        }
        const chaptersLeftInBook = totalChapters - currentChapter + 1;
        const chaptersToReadInBook = Math.min(chaptersLeftInBook, plan.details.chaptersPerDay - chaptersReadInDay);
        const startChapter = currentChapter, endChapter = currentChapter + chaptersToReadInBook - 1;
        if (dailyReading) dailyReading += '; ';
        dailyReading += `${bookName} ${startChapter}${endChapter > startChapter ? `-${endChapter}` : ''}`;
        chaptersReadInDay += chaptersToReadInBook;
        currentChapter = endChapter + 1;
        if (chaptersReadInDay >= plan.details.chaptersPerDay) {
            schedule.push(dailyReading); dailyReading = ''; chaptersReadInDay = 0;
        }
        if (currentChapter > totalChapters) {
            currentBookIndex++; currentChapter = 1;
        }
    }
    if (dailyReading) schedule.push(dailyReading);
    return schedule;
};

const getBookDisplayName = (book: string) => {
  if (book.endsWith('s')) return book.slice(0, -1);
  return book;
};

const HomePage: React.FC<HomePageProps> = ({
  userProfile,
  activePlan,
  isDailyTaskCompleted,
  onNavigateToPlan,
  onContinueReading,
  onNavigateToAnnouncements,
  onNavigateToDiscipleship,
  onNavigateToGiving,
  onNavigateToBible,
  onNavigateToSermons,
}) => {
  const [bibleFact, setBibleFact] = useState<string>('');
  const [isLoadingFact, setIsLoadingFact] = useState(true);
  const [currentTip, setCurrentTip] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [liveStream, setLiveStream] = useState<LiveStreamInfo | null>(null);
  const [streamSwappedNotice, setStreamSwappedNotice] = useState<string | null>(null);
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);

  const API_BASE_URL = getApiBaseUrl();

  // Periodic polling for active YouTube Live broadcast & automatic stream cut recovery
  const fetchActiveLiveStream = async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) setIsRefreshingLive(true);
      const res = await fetch(`${API_BASE_URL}/community/live-stream`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.is_live && data.video_id) {
          setLiveStream((prev) => {
            // If the stream link changed (e.g. pastor restarted broadcast due to network cut)
            if (prev && prev.video_id && prev.video_id !== data.video_id) {
              setStreamSwappedNotice(`Live stream updated to current feed: ${data.title}`);
              setTimeout(() => setStreamSwappedNotice(null), 9000);
            }
            return data;
          });
        } else {
          setLiveStream(null);
        }
      }
    } catch (err) {
      console.warn('Could not refresh live stream status:', err);
    } finally {
      if (showRefreshIndicator) setIsRefreshingLive(false);
    }
  };

  useEffect(() => {
    fetchActiveLiveStream();
    const interval = setInterval(() => {
      fetchActiveLiveStream();
    }, 25000);

    return () => clearInterval(interval);
  }, [API_BASE_URL]);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/community/announcements`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setAnnouncements(data);
          } else if (data && typeof data === 'object') {
            setAnnouncements(data.announcements || []);
          }
        }
      } catch (err) {
        console.warn('Failed to load community bulletins:', err);
      }
    };

    fetchAnnouncements();
  }, [API_BASE_URL]);

  const currentDate = useMemo(() => new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }), []);

  useEffect(() => {
    const fetchBibleFact = async () => {
        try {
            setIsLoadingFact(true);
            const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY;
            
            if (!apiKey) {
                console.warn('OpenRouter API key not found, using fallback fact');
                setBibleFact("The word KOINONIA means fellowship and it connotes intimacy and communion.");
                return;
            }
            
            const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': window.location.origin,
                    'X-Title': 'Gethsemane Bible App',
                },
                body: JSON.stringify({
                    model: 'openai/gpt-3.5-turbo',
                    messages: [
                        {
                            role: 'user',
                            content: 'Tell me an interesting, little-known fact about the Bible in one concise sentence, suitable for a "Did you know?" section in an app. For example, "The word KOINONIA means fellowship and it connotes intimacy and communion."'
                        }
                    ],
                    max_tokens: 100,
                    temperature: 0.7,
                }),
            });

            if (!response.ok) {
                throw new Error(`API call failed: ${response.statusText}`);
            }

            const data = await response.json();
            const fact = data.choices?.[0]?.message?.content || "The word KOINONIA means fellowship and it connotes intimacy and communion.";
            setBibleFact(fact);
        } catch (error) {
            console.error("Failed to fetch Bible fact:", error);
            setBibleFact("The word KOINONIA means fellowship and it connotes intimacy and communion.");
        } finally {
            setIsLoadingFact(false);
        }
    };
    fetchBibleFact();
  }, []);

  const tips = useMemo(() => {
    const base = bibleFact ? [bibleFact] : [];
    const filled = [...base];
    while (filled.length < 3) filled.push(base[0] || 'The word KOINONIA means fellowship and it connotes intimacy and communion.');
    return filled.slice(0, 3);
  }, [bibleFact]);

  const minSwipeDistance = 50;
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.targetTouches[0].clientX);
    setIsDragging(true);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null || !isDragging) return;
    const currentX = e.targetTouches[0].clientX;
    setDragOffset(currentX - touchStartX);
  };
  const handleTouchEnd = () => {
    if (!isDragging || touchStartX === null) return;
    setIsDragging(false);
    if (dragOffset < -minSwipeDistance && currentTip < tips.length - 1) {
      setCurrentTip(currentTip + 1);
    } else if (dragOffset > minSwipeDistance && currentTip > 0) {
      setCurrentTip(currentTip - 1);
    }
    setDragOffset(0);
    setTouchStartX(null);
  };

  const planDetails = useMemo(() => {
    if (!activePlan || !activePlan.startDate) return null;

    const schedule = generateReadingSchedule(activePlan);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const planStartDate = new Date(activePlan.startDate);
    planStartDate.setHours(0, 0, 0, 0);

    const dayOfPlan = Math.floor((today.getTime() - planStartDate.getTime()) / (1000 * 60 * 60 * 24));
    const todaysReading = dayOfPlan >= 0 && dayOfPlan < schedule.length ? schedule[dayOfPlan] : null;
    
    let book = '', chapters = '';
    if (todaysReading) {
      const firstReading = todaysReading.split('; ')[0];
      const parts = firstReading.split(' ');
      book = parts.slice(0, -1).join(' ');
      chapters = parts[parts.length - 1];
    }
    
    return {
      dayOfPlan: dayOfPlan + 1,
      progress: activePlan.progress || 0,
      todaysReading,
      book,
      chapters
    };
  }, [activePlan]);
  
  const firstName = getFirstName(userProfile?.name);

  const doYouKnowSection = (
    <section className="mt-10">
      <h3 className="text-2xl font-bold text-brand-dark">Excerpts</h3>
      <div 
        className="relative mt-4 bg-[#E8EDE3] rounded-2xl min-h-[96px] overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {isLoadingFact ? (
          <div className="p-6 animate-pulse flex space-x-4 w-full">
              <div className="flex-1 space-y-3 py-1">
                <div className="h-2 bg-gray-200 rounded"></div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="h-2 bg-gray-200 rounded col-span-2"></div>
                  <div className="h-2 bg-gray-200 rounded col-span-1"></div>
                </div>
              </div>
            </div>
        ) : (
          tips.map((tip, index) => (
            <div
              key={index}
              className="absolute inset-0 p-6 flex items-center"
              style={{
                transform: `translateX(calc(${(index - currentTip) * 100}% + ${dragOffset}px))`,
                transition: isDragging ? 'none' : 'transform 0.4s ease-in-out',
              }}
            >
              <p className="text-brand-primary leading-relaxed text-[15px]">{tip}</p>
            </div>
          ))
        )}
      </div>
      <div className="flex justify-center items-center gap-2 mt-4">
        {tips.map((_, i) => (
          <div
            key={i}
            className={`rounded-full transition-all ${
              i === currentTip ? 'w-5 h-2 bg-brand-dark' : 'w-2 h-2 bg-gray-300'
            }`}
          />
        ))}
      </div>
    </section>
  );

  const ministryHubSection = (
    <section className="mt-6 mb-2 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-brand-dark">Ministry Hub & Discipleship</h3>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {onNavigateToDiscipleship && (
          <button
            onClick={onNavigateToDiscipleship}
            className="flex flex-col justify-between p-4 rounded-3xl bg-white border border-gray-200 shadow-xs hover:shadow-md hover:border-brand-green/30 text-left transition-all cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-brand-green/10 text-brand-green flex items-center justify-center mb-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
              </svg>
            </div>
            <div>
              <h4 className="text-xs font-bold text-brand-dark">Discipleship</h4>
              <p className="text-[10px] text-brand-secondary mt-0.5">GFC, GWD, GSOM & ESG</p>
            </div>
          </button>
        )}

        {onNavigateToGiving && (
          <button
            onClick={onNavigateToGiving}
            className="flex flex-col justify-between p-4 rounded-3xl bg-white border border-gray-200 shadow-xs hover:shadow-md hover:border-brand-green/30 text-left transition-all cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-xs font-bold text-brand-dark">Giving</h4>
              <p className="text-[10px] text-brand-secondary mt-0.5">Tithes, Seeds & Partners</p>
            </div>
          </button>
        )}
      </div>
    </section>
  );

  const liveStreamSection = liveStream ? (
    <section className="mt-6 mb-3">
      <div className="rounded-3xl bg-gradient-to-br from-red-950 via-neutral-900 to-black border-2 border-red-600/40 p-5 text-white shadow-2xl overflow-hidden relative">
        {/* Stream Swapped Dynamic Alert */}
        {streamSwappedNotice && (
          <div className="mb-3 p-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
            <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{streamSwappedNotice}</span>
          </div>
        )}

        {/* Live indicator badge */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-red-600 text-white tracking-wider animate-pulse shadow-md">
            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            LIVE NOW
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchActiveLiveStream(true)}
              disabled={isRefreshingLive}
              title="Refresh live stream feed"
              className="p-1 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <svg className={`w-3.5 h-3.5 ${isRefreshingLive ? 'animate-spin text-amber-400' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            <span className="text-[11px] font-medium text-red-200/80 bg-red-950/60 px-2.5 py-0.5 rounded-full border border-red-500/20">
              Gethsemane Online
            </span>
          </div>
        </div>

        <h3 className="text-lg font-bold text-white mt-2 leading-snug">
          {liveStream.title}
        </h3>

        {liveStream.content && (
          <p className="text-xs text-neutral-300 mt-1 leading-relaxed line-clamp-2">
            {liveStream.content}
          </p>
        )}

        {/* Embedded YouTube Player */}
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black my-3.5 border border-red-500/30">
          <iframe
            key={liveStream.video_id}
            src={`https://www.youtube.com/embed/${liveStream.video_id}?autoplay=0&rel=0&modestbranding=1`}
            title={liveStream.title}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>

        {/* Action button */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <a
            href={liveStream.video_url || `https://www.youtube.com/watch?v=${liveStream.video_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
          >
            Watch on YouTube
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
          <span className="text-[11px] text-neutral-400">Join the live ministration</span>
        </div>
      </div>
    </section>
  ) : null;

  // Filter out any manual announcement that is already shown as the liveStream
  const generalAnnouncements = announcements.filter((item) => {
    if (liveStream && liveStream.video_id && item.action_url?.includes(liveStream.video_id)) {
      return false;
    }
    const isLive = (item.badge_text || '').toLowerCase() === 'live' || (item.target_scope || '').toLowerCase() === 'live';
    if (liveStream && isLive) return false;
    return true;
  });

  const announcementsSection = generalAnnouncements.length > 0 ? (
    <section className="mt-6 mb-2">
      <div className="rounded-3xl bg-gradient-to-r from-neutral-900 via-indigo-950 to-neutral-900 border border-indigo-500/30 p-5 text-white shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 uppercase tracking-wider">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
            </svg>
            {generalAnnouncements[0].badge_text || 'Ministry Bulletin'}
          </span>
          <span className="text-[11px] text-neutral-400">
            {formatDisplayDate(generalAnnouncements[0].published_at)}
          </span>
        </div>

        <h4 className="text-base font-bold text-white mt-1">
          {generalAnnouncements[0].title}
        </h4>

        <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
          {generalAnnouncements[0].content}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          {generalAnnouncements[0].action_url ? (
            <a
              href={generalAnnouncements[0].action_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow transition-all cursor-pointer"
            >
              Learn More
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </a>
          ) : (
            <span />
          )}

          {onNavigateToAnnouncements && (
            <button
              onClick={onNavigateToAnnouncements}
              className="text-[11px] text-indigo-300 hover:text-white font-bold cursor-pointer"
            >
              View Bulletin History →
            </button>
          )}
        </div>
      </div>
    </section>
  ) : null;

  const officialChannelsSection = (
    <section className="mt-8 mb-2">
      <div className="rounded-3xl bg-white border border-gray-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-green/10 text-brand-green text-[10px] font-bold uppercase tracking-wider">
            Official Channels
          </span>
          <span className="text-[11px] text-gray-400 font-medium">Gethsemane Media</span>
        </div>

        <h3 className="text-sm font-bold text-brand-dark">Gethsemane Kingdom Network International</h3>
        <p className="text-xs text-brand-secondary mt-0.5 mb-3.5 leading-relaxed">
          Follow daily audio teachings, livestream ministrations, and reach our official ministry line.
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
          <a
            href="https://t.me/GKNI_Official"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 p-2.5 rounded-2xl bg-sky-50/50 border border-sky-200/60 text-sky-800 hover:bg-sky-100/60 transition-colors"
          >
            <TelegramIcon size={16} className="text-sky-500 shrink-0" />
            <span className="truncate">Telegram</span>
          </a>

          <a
            href="https://youtube.com/@GKNIOfficial"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 p-2.5 rounded-2xl bg-red-50/50 border border-red-200/60 text-red-800 hover:bg-red-100/60 transition-colors"
          >
            <YouTubeIcon size={16} className="text-red-500 shrink-0" />
            <span className="truncate">YouTube</span>
          </a>

          <a
            href="https://www.facebook.com/GKNIOfficial"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 p-2.5 rounded-2xl bg-blue-50/50 border border-blue-200/60 text-blue-800 hover:bg-blue-100/60 transition-colors"
          >
            <FacebookIcon size={16} className="text-blue-600 shrink-0" />
            <span className="truncate">Facebook</span>
          </a>

          <a
            href="https://www.instagram.com/gkni.official"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-pink-50/50 border border-pink-200/60 text-pink-800 hover:bg-pink-100/60 transition-colors"
          >
            <InstagramIcon size={16} className="text-pink-600 shrink-0" />
            <span className="truncate">Instagram</span>
          </a>

          <a
            href="https://wa.me/2349034694585"
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 flex items-center gap-2.5 p-2.5 rounded-2xl bg-emerald-50/60 border border-emerald-300 text-emerald-800 hover:bg-emerald-100/60 transition-colors"
          >
            <WhatsAppIcon size={16} className="text-emerald-600 shrink-0" />
            <div className="min-w-0 flex-1 truncate">
              <span className="font-bold">Official WhatsApp: </span>
              <span className="font-normal text-[11px]">+234 903 469 4585</span>
            </div>
          </a>
        </div>
      </div>
    </section>
  );

  // Design System Spec Section 4.6: Card — Featured/Hero Progress Card
  // Background: color-primary (#3F7800), radius-card-lg (22px), badge: color-accent (#B6710D)
  const todaysTaskSection = planDetails ? (
    <section className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-brand-neutral uppercase tracking-wider">Today&apos;s Reading</h3>
        <span className="text-xs text-brand-secondary font-medium">{currentDate}</span>
      </div>
      <div className="relative overflow-hidden rounded-card-lg p-6 bg-brand-primary text-white shadow-md">
        <div className="inline-block bg-brand-accent text-white text-xs font-bold px-3.5 py-1 rounded-pill mb-4 shadow-xs">
          Day {planDetails.dayOfPlan}
        </div>
        <h2 className="text-3xl font-bold text-white leading-tight">
          {getBookDisplayName(planDetails.book)} {planDetails.chapters}
        </h2>
        <p className="text-sm text-white/80 font-normal mt-1 mb-5">
          {activePlan?.title || 'Daily Scripture Portion'}
        </p>
        <div className="flex items-center justify-between pt-3 border-t border-white/15">
          <div className="flex items-center gap-2 text-white/90 text-xs font-medium">
            <RefreshIcon size={16} className="text-white/80" />
            <span>{planDetails.progress}% completed</span>
          </div>
          <button
            onClick={() => onContinueReading(planDetails.book, planDetails.chapters)}
            className="w-11 h-11 rounded-pill bg-white text-brand-primary flex items-center justify-center shadow-md hover:bg-white/95 transition-all cursor-pointer"
            aria-label="Continue reading"
          >
            <svg className="w-5 h-5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  ) : null;

  // Desktop only: shortcuts that fill the wide home column. Phones use the tab bar instead.
  const quickLinks = [
    { label: 'Read the Bible', hint: 'KJV, AMP and NLT', onClick: onNavigateToBible, path: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
    { label: 'Sermons', hint: 'Messages and teachings', onClick: onNavigateToSermons, path: 'M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3' },
    { label: 'Reading plans', hint: 'Join or create a plan', onClick: onNavigateToPlan, path: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { label: 'Announcements', hint: 'News from the ministry', onClick: onNavigateToAnnouncements, path: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
  ].filter((link) => Boolean(link.onClick));

  const quickAccessSection = quickLinks.length > 0 ? (
    <section className="hidden lg:block mt-10">
      <h3 className="text-base font-semibold text-brand-dark">Quick access</h3>
      <div className="mt-4 grid grid-cols-2 2xl:grid-cols-4 gap-4">
        {quickLinks.map((link) => (
          <button
            key={link.label}
            onClick={link.onClick}
            className="group flex items-center gap-4 p-5 rounded-3xl bg-white border border-gray-200 shadow-xs hover:shadow-md hover:border-brand-primary/30 text-left transition-all cursor-pointer"
          >
            <span className="w-12 h-12 shrink-0 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center group-hover:bg-brand-primary group-hover:text-white transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={link.path} />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-brand-dark">{link.label}</span>
              <span className="block text-xs text-brand-secondary mt-0.5">{link.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  ) : null;

  return (
    <main className="flex-grow px-6 pt-2 overflow-y-auto lg:px-0 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)] xl:gap-x-12 xl:items-start">
      {activePlan && planDetails && planDetails.todaysReading ? (
        <>
          <div className="min-w-0">
          {isDailyTaskCompleted ? (
            <section className="mt-6">
              <div className="flex justify-between items-start gap-4">
                <h2 className="text-3xl text-brand-dark leading-tight max-w-[50%]">
                  {activePlan.title}
                </h2>
                <div className="text-right shrink-0">
                  <p className="text-sm text-brand-secondary">{currentDate}</p>
                  <h2 className="text-2xl font-bold text-brand-dark mt-1 leading-tight">
                    Daily task<br />completed
                  </h2>
                </div>
              </div>
              <div className="flex justify-between items-center mt-6 text-brand-secondary text-sm">
                <div className="flex items-center gap-2">
                  <CalendarIcon size={20} className="text-brand-secondary" />
                  <span>Day {planDetails.dayOfPlan}</span>
                </div>
                <div className="flex items-center gap-2">
                  <RefreshIcon size={20} className="text-brand-secondary" />
                  <span>{planDetails.progress}% done</span>
                </div>
              </div>
            </section>
          ) : (
            todaysTaskSection
          )}

          {doYouKnowSection}
          {quickAccessSection}
          {liveStreamSection}
          {announcementsSection}
          </div>
          <div className="xl:pt-4">
          {ministryHubSection}
          {officialChannelsSection}
          <div className="pb-24 lg:pb-12" />
          </div>
        </>
      ) : (
         <>
          <div className="min-w-0">
          <section>
            <div className="text-brand-primary pt-10">
                <h1 className="text-2xl">Hello, {firstName}</h1>
                <p className="text-2xl">{activePlan ? activePlan.title : 'Welcome!'}</p>
            </div>
           </section>
           
           {doYouKnowSection}
           {quickAccessSection}
           {liveStreamSection}
           {announcementsSection}
           </div>
           <div className="xl:pt-4">
           {ministryHubSection}
           {officialChannelsSection}
            
            <section className="mt-8 pb-24 lg:pb-12">
              <h3 className="text-base font-medium text-brand-primary">Today&apos;s task</h3>
              <div className="mt-3 bg-white p-5 rounded-2xl text-brand-dark shadow-sm text-center">
                <p className="font-medium">{activePlan ? "You've completed this plan!" : "No active plan."}</p>
                <p className="text-sm text-brand-secondary mt-1">{activePlan ? "Great job!" : "Start a new plan to see your daily tasks here."}</p>
                <button onClick={onNavigateToPlan} className="mt-4 px-6 py-2 bg-brand-dark text-white rounded-full font-semibold text-sm hover:bg-opacity-90 transition-colors cursor-pointer">
                    {activePlan ? "Choose a New Plan" : "Explore Plans"}
                </button>
              </div>
            </section>
           </div>
        </>
      )}
    </main>
  );
};

export default HomePage;
