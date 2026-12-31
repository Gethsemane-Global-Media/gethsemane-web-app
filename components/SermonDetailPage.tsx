import React, { useEffect, useState } from 'react';
import { Sermon, displayDuration, fetchSermon, hasStreamableAudio } from '../services/sermonService';
import { pause, playMessage } from '../services/audioPlayer';
import { isGuest } from '../services/guest';
import { playedLabel, setPlayed, useListeningRecord } from '../services/listeningStore';
import { getYouTubeEmbedUrl, getYouTubeVideoId } from '../utils/mediaUtils';
import { formatDisplayDate } from '../utils/dateUtils';
import { clock } from '../utils/time';
import { HeartButton } from './player/Heart';
import { MessageAudioCard } from './player/MessageAudioCard';
import { ShareButton } from './player/Share';

interface Props {
  sermon: Sermon;
  onNavigateBack: () => void;
  /** Shown to a guest in place of the notes. */
  children?: React.ReactNode;
}

type StudyTab = 'notes' | 'chapters' | 'qa';

/** Renders inline **bold** and *italic* Markdown safely as React nodes. */
const renderInlineMarkdown = (text: string): React.ReactNode => {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, i) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={i} className="font-bold text-brand-dark">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={i} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{token}</React.Fragment>;
  });
};

export const SermonDetailPage: React.FC<Props> = ({ sermon, onNavigateBack, children }) => {
  const guest = isGuest();
  const [detail, setDetail] = useState<Sermon>(sermon);
  const [loadingStudy, setLoadingStudy] = useState(false);
  const [studyTab, setStudyTab] = useState<StudyTab>('notes');

  useEffect(() => {
    setDetail(sermon);
    setStudyTab('notes');

    // The library list hides study_notes, sections and answers; fetch full sermon detail for signed-in listeners.
    if (guest) return;
    if (sermon.study_notes || (sermon.sections && sermon.sections.length > 0)) return;

    let active = true;
    setLoadingStudy(true);
    fetchSermon(sermon.id)
      .then((full) => {
        if (active && full) {
          setDetail((prev) => ({ ...prev, ...full }));
        }
      })
      .finally(() => {
        if (active) setLoadingStudy(false);
      });

    return () => {
      active = false;
    };
  }, [sermon, guest]);

  const hasPlayableVideo = Boolean(detail.youtube_video_url && getYouTubeVideoId(detail.youtube_video_url));
  const embedUrl = getYouTubeEmbedUrl(detail.youtube_video_url);
  const canStream = hasStreamableAudio(detail);
  // Audio we can play in the app comes first; otherwise open on the video when there is one.
  const [activeTab, setActiveTab] = useState<'video' | 'audio'>(canStream || !hasPlayableVideo ? 'audio' : 'video');

  const record = useListeningRecord(detail.id);
  const isCompleted = record.played;
  const label = playedLabel(record);

  // The video starts by itself, so the audio makes way for it.
  useEffect(() => {
    if (activeTab === 'video') pause();
  }, [activeTab]);

  const handleToggleListened = () => void setPlayed(detail.id, !isCompleted);

  const jumpToAudio = (seconds: number) => {
    if (!canStream) return;
    setActiveTab('audio');
    void playMessage(detail, Math.max(0, Math.floor(seconds)));
  };

  const studySections = detail.sections ?? [];
  const studyTeaches = detail.teaches ?? [];
  const studyAnswers = detail.answers ?? [];
  const studyRefs = detail.scripture_references ?? [];
  const studyTopics = detail.topics ?? [];
  const rawNotesMarkdown = detail.study_notes || detail.sermon_notes || '';
  // Avoid repeating the summary paragraph if study_notes starts with an identical "## Summary" section.
  const notesMarkdown = (() => {
    if (!rawNotesMarkdown || !detail.summary) return rawNotesMarkdown;
    const match = rawNotesMarkdown.match(/^##\s+Summary\s*\r?\n+([\s\S]*?)(?=\r?\n+##\s+|$)/i);
    if (!match) return rawNotesMarkdown;
    const normA = match[1].trim().replace(/\s+/g, ' ').toLowerCase();
    const normB = detail.summary.trim().replace(/\s+/g, ' ').toLowerCase();
    if (normA === normB || normA.startsWith(normB.slice(0, 80))) {
      return rawNotesMarkdown.slice(match[0].length).trimStart();
    }
    return rawNotesMarkdown;
  })();
  const hasPublishedStudy = Boolean(
    detail.study_notes ||
      detail.summary ||
      studySections.length > 0 ||
      studyTeaches.length > 0 ||
      studyAnswers.length > 0
  );

  const renderMarkdownNotes = (notes?: string | null) => {
    if (!notes) {
      return (
        <div className="py-4 text-center text-xs text-brand-secondary italic">
          No scriptural notes recorded for this ministration.
        </div>
      );
    }

    const lines = notes.split('\n');
    return (
      <div className="space-y-2 text-[13px] leading-relaxed text-brand-dark">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1" />;

          if (trimmed.startsWith('### ')) {
            return (
              <h4 key={idx} className="text-[13px] font-bold text-brand-dark pt-2 pb-0.5 border-b border-gray-100">
                {renderInlineMarkdown(trimmed.replace('### ', ''))}
              </h4>
            );
          }
          if (trimmed.startsWith('## ')) {
            return (
              <h3 key={idx} className="text-sm font-extrabold text-brand-dark pt-3 pb-1 border-b border-gray-200">
                {renderInlineMarkdown(trimmed.replace('## ', ''))}
              </h3>
            );
          }
          if (trimmed.startsWith('# ')) {
            return (
              <h2 key={idx} className="text-base font-black text-brand-dark pt-2 pb-0.5">
                {renderInlineMarkdown(trimmed.replace('# ', ''))}
              </h2>
            );
          }
          if (trimmed.startsWith('> ')) {
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-brand-green pl-3 py-1.5 bg-brand-green/5 rounded-r-lg text-brand-dark font-serif italic text-[12.5px]"
              >
                {renderInlineMarkdown(trimmed.replace('> ', ''))}
              </blockquote>
            );
          }
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            return (
              <div key={idx} className="flex items-start gap-2 ml-0.5 text-[12.5px] text-brand-dark/90">
                <span className="text-brand-green font-bold shrink-0">•</span>
                <span>{renderInlineMarkdown(trimmed.substring(2))}</span>
              </div>
            );
          }
          const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/);
          if (numbered) {
            return (
              <div key={idx} className="flex items-start gap-2 ml-0.5 text-[12.5px] text-brand-dark/90">
                <span className="text-brand-green font-bold shrink-0 tabular-nums">{numbered[1]}.</span>
                <span>{renderInlineMarkdown(numbered[2])}</span>
              </div>
            );
          }

          return (
            <p key={idx} className="text-[12.5px] text-brand-secondary leading-relaxed">
              {renderInlineMarkdown(trimmed)}
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-brand-bg pb-28 lg:pb-12">
      {/* Top Sticky App Header */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200/80 bg-white/95 px-3.5 py-2.5 backdrop-blur-md">
        <button
          onClick={onNavigateBack}
          className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-brand-dark hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-xs font-bold">Library</span>
        </button>

        <div className="min-w-0 flex-1 truncate px-2 text-center text-xs font-bold text-brand-dark lg:text-base">
          {detail.title}
        </div>

        <HeartButton sermon={detail} className="-my-2 mr-1 text-brand-primary hover:bg-brand-nav-active-bg" />
        {!guest && (
          <button
            onClick={handleToggleListened}
            aria-pressed={isCompleted}
            title={isCompleted ? 'Remove the played mark' : 'Mark as played'}
            className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-xl text-[10.5px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
              isCompleted
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-gray-100 text-brand-secondary hover:text-brand-dark'
            }`}
          >
            {isCompleted ? (
              <>
                <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Played</span>
              </>
            ) : (
              <span>Mark as played</span>
            )}
          </button>
        )}
      </div>

      <div className="mx-auto max-w-2xl px-3.5 sm:px-5 pt-3 space-y-3 lg:max-w-none lg:px-0 lg:pt-6 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-6 lg:items-start">
        {/* Compact Media Player Card */}
        <div className={`overflow-hidden rounded-2xl bg-white border border-gray-200/90 shadow-2xs ${guest ? 'lg:row-span-2' : ''}`}>
          {/* Compact Media Selector Tabs */}
          {hasPlayableVideo && (
            <div className="flex border-b border-gray-100 p-1.5 gap-1.5 bg-gray-50/60">
              <button
                onClick={() => setActiveTab('video')}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'video'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'bg-white text-brand-secondary hover:text-brand-dark border border-gray-200/60'
                }`}
              >
                <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
                <span>YouTube Video</span>
              </button>

              {(detail.has_audio || canStream || detail.telegram_audio_url) && (
                <button
                  onClick={() => setActiveTab('audio')}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'audio'
                      ? 'bg-brand-dark text-white shadow-2xs'
                      : 'bg-white text-brand-secondary hover:text-brand-dark border border-gray-200/60'
                  }`}
                >
                  <svg className="w-3 h-3 fill-none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"/>
                  </svg>
                  <span>Audio Stream</span>
                </button>
              )}
            </div>
          )}

          {/* Player Viewport */}
          <div className="bg-black/95">
            {activeTab === 'video' && embedUrl ? (
              <div className="relative aspect-video w-full">
                <iframe
                  src={embedUrl}
                  title={detail.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : canStream ? (
              <MessageAudioCard sermon={detail} />
            ) : (
              <div className="p-5 text-center space-y-3 bg-gradient-to-b from-neutral-900 to-neutral-950 text-white">
                <div className="w-12 h-12 mx-auto rounded-full bg-brand-green/20 border border-brand-green/30 flex items-center justify-center text-brand-green">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                  </svg>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-white">Apostolic Audio Ministration</h4>
                  <p className="text-[10.5px] text-neutral-400 mt-0.5">Duration: {displayDuration(detail) || 'Full Ministration'}</p>
                </div>

                {detail.telegram_audio_url && (
                  <div className="pt-1">
                    <a
                      href={detail.telegram_audio_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-[11px] shadow-xs transition-all cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                      </svg>
                      <span>Listen on Telegram Audio CDN</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Compact Message Metadata Card */}
        <div className="rounded-2xl bg-white p-3.5 sm:p-4 border border-gray-200/90 shadow-2xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="rounded-full bg-brand-green/10 px-2 py-0.5 text-[10px] font-extrabold text-brand-green">
                {detail.service_type}
              </span>
              {detail.series && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {detail.series.title} {detail.series_part ? `(${detail.series_part})` : ''}
                </span>
              )}
            </div>

            {label && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                {label}
              </span>
            )}
          </div>

          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 pt-1.5 text-base sm:text-lg font-black text-brand-dark leading-tight">
              {detail.title}
            </h1>
            <ShareButton
              sermon={detail}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-brand-nav-active-bg px-4 text-sm font-semibold text-brand-primary transition-transform active:scale-95 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-brand-secondary pt-1 border-t border-gray-100">
            <span>Ministered by <strong className="text-brand-dark font-bold">{detail.speaker}</strong></span>
            <span>•</span>
            <span>{formatDisplayDate(detail.date_preached) || `${detail.month || ''} ${detail.year || ''}`}</span>
          </div>

          {!guest && studyTopics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gray-100">
              {studyTopics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10.5px] font-medium text-brand-secondary"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Study Notes, Chapters & Q&A Card */}
        {guest ? children : (
          <div className="rounded-2xl bg-white p-4 sm:p-5 border border-gray-200/90 shadow-2xs space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-brand-green shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <h3 className="text-sm font-bold text-brand-dark">Study Notes &amp; Scripture Guide</h3>
              </div>

              {hasPublishedStudy && (studySections.length > 0 || studyAnswers.length > 0) && (
                <div className="flex items-center gap-1 rounded-xl bg-gray-100 p-1">
                  <button
                    type="button"
                    onClick={() => setStudyTab('notes')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      studyTab === 'notes'
                        ? 'bg-white dark:bg-gray-300 text-brand-dark shadow-2xs'
                        : 'text-brand-secondary hover:text-brand-dark'
                    }`}
                  >
                    Notes
                  </button>
                  {studySections.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setStudyTab('chapters')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                        studyTab === 'chapters'
                          ? 'bg-white dark:bg-gray-300 text-brand-dark shadow-2xs'
                          : 'text-brand-secondary hover:text-brand-dark'
                      }`}
                    >
                      Chapters ({studySections.length})
                    </button>
                  )}
                  {studyAnswers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setStudyTab('qa')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                        studyTab === 'qa'
                          ? 'bg-white dark:bg-gray-300 text-brand-dark shadow-2xs'
                          : 'text-brand-secondary hover:text-brand-dark'
                      }`}
                    >
                      Q&amp;A ({studyAnswers.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            {loadingStudy && !hasPublishedStudy && !notesMarkdown ? (
              <div className="py-6 text-center text-xs text-brand-secondary">
                Loading study notes…
              </div>
            ) : studyTab === 'chapters' && studySections.length > 0 ? (
              <div className="space-y-2.5 max-w-4xl">
                {studySections.map((sec, idx) => {
                  const hasTime = typeof sec.start_seconds === 'number' && sec.start_seconds >= 0;
                  return (
                    <div
                      key={`${sec.title}-${idx}`}
                      className="rounded-xl border border-gray-100 bg-gray-50/60 p-3.5 transition-colors hover:border-brand-green/30"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-[13px] font-bold text-brand-dark">{sec.title}</h4>
                        {hasTime && (
                          canStream ? (
                            <button
                              type="button"
                              onClick={() => jumpToAudio(sec.start_seconds!)}
                              className="inline-flex items-center gap-1 rounded-full bg-brand-green/10 px-2.5 py-1 text-[11px] font-bold tabular-nums text-brand-green hover:bg-brand-green hover:text-white transition-colors cursor-pointer"
                            >
                              <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
                                <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                              </svg>
                              <span>{clock(sec.start_seconds!)}</span>
                            </button>
                          ) : (
                            <span className="rounded-full bg-gray-200/80 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-brand-secondary">
                              {clock(sec.start_seconds!)}
                            </span>
                          )
                        )}
                      </div>
                      {sec.summary && (
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-brand-secondary">
                          {sec.summary}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : studyTab === 'qa' && studyAnswers.length > 0 ? (
              <div className="space-y-3 max-w-4xl">
                {studyAnswers.map((item, idx) => {
                  const hasTime = typeof item.start_seconds === 'number' && item.start_seconds >= 0;
                  return (
                    <div
                      key={`${item.question}-${idx}`}
                      className="rounded-xl border border-gray-100 bg-gray-50/60 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="text-[13px] font-bold text-brand-dark leading-snug">
                          {item.question}
                        </h4>
                        {hasTime && canStream && (
                          <button
                            type="button"
                            onClick={() => jumpToAudio(item.start_seconds!)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-green/10 px-2.5 py-1 text-[11px] font-bold tabular-nums text-brand-green hover:bg-brand-green hover:text-white transition-colors cursor-pointer"
                          >
                            <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
                              <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                            </svg>
                            <span>Listen · {clock(item.start_seconds!)}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-brand-secondary">
                        {item.answer}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 max-w-4xl">
                {detail.summary && (
                  <div className="rounded-xl bg-brand-green/5 border border-brand-green/15 p-3.5">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wide text-brand-green mb-1">
                      Summary
                    </h4>
                    <p className="text-[13px] leading-relaxed text-brand-dark">
                      {detail.summary}
                    </p>
                  </div>
                )}

                {studyTeaches.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-extrabold uppercase tracking-wide text-brand-dark/70">
                      What This Message Teaches
                    </h4>
                    <ul className="space-y-1.5">
                      {studyTeaches.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-brand-dark/90">
                          <span className="mt-0.5 text-brand-green font-bold shrink-0">✓</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {studyRefs.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-extrabold uppercase tracking-wide text-brand-dark/70">
                      Scripture References
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {studyRefs.map((ref) => (
                        <span
                          key={ref}
                          className="rounded-lg bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-900"
                        >
                          {ref}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {notesMarkdown ? (
                  <div className="pt-2 border-t border-gray-100">
                    {renderMarkdownNotes(notesMarkdown)}
                  </div>
                ) : !hasPublishedStudy ? (
                  renderMarkdownNotes(null)
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
