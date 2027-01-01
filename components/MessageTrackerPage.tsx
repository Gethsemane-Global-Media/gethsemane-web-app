import React, { useEffect, useMemo, useState } from 'react';
import { useUserProfile } from '../hooks/useUserProfile';
import { playMessage } from '../services/audioPlayer';
import { ListeningRecord, playCount, playedLabel, pullProgress, resumePoint, useListeningRecords } from '../services/listeningStore';
import { Sermon, fetchSermons, hasStreamableAudio } from '../services/sermonService';
import { clock } from '../utils/time';
import { SermonPlayerModal } from './SermonPlayerModal';

/** Seconds heard, counting every finished play and the one in progress. */
const heardSeconds = (record: ListeningRecord): number =>
  playCount(record) * record.duration + (record.counted ? 0 : Math.min(record.listened, record.duration));

export const MessageTrackerPage: React.FC<{ onNavigateBack?: () => void }> = ({ onNavigateBack }) => {
  const [profile] = useUserProfile();
  const records = useListeningRecords();
  const [sermons, setSermons] = useState<Sermon[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSermon, setActiveSermon] = useState<Sermon | null>(null);

  useEffect(() => {
    let current = true;
    void Promise.all([fetchSermons({ per_page: 500 }), pullProgress()]).then(([library]) => {
      if (!current) return;
      setSermons(library.data || []);
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, []);

  const progressItems = useMemo(
    () =>
      sermons
        .filter((sermon) => records[sermon.id] && (records[sermon.id].played || resumePoint(records[sermon.id]) > 0))
        .map((sermon) => ({ sermon, record: records[sermon.id] }))
        .sort((a, b) => b.record.updatedAt - a.record.updatedAt),
    [sermons, records]
  );

  const totalHours = (progressItems.reduce((sum, { record }) => sum + heardSeconds(record), 0) / 3600).toFixed(1);
  const completedCount = progressItems.filter(({ record }) => record.played).length;
  const inProgressCount = progressItems.filter(({ record }) => !record.counted && resumePoint(record) > 0).length;

  return (
    <div className="flex-1 w-full max-w-full p-4 sm:p-6 pb-28 overflow-x-hidden lg:pb-12">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl bg-white border border-gray-200/80 p-5 sm:p-6 shadow-sm mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-green/10 border border-brand-green/20 text-brand-green text-[11px] font-semibold uppercase tracking-wider">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 20V10M18 20V4M6 20v-4" />
            </svg>
            <span>Growth Telemetry</span>
          </div>
          {onNavigateBack && (
            <button
              onClick={onNavigateBack}
              className="text-xs text-brand-secondary hover:text-brand-dark px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 font-semibold transition-colors"
            >
              Back
            </button>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-brand-dark tracking-tight mt-1">Message Listening Tracker</h1>
        <p className="mt-1.5 text-xs sm:text-sm text-brand-secondary leading-relaxed">
          Accountability metrics for audio & video sermons consumed across ministry archives.
        </p>

        {profile.student && (
          <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/60 text-amber-800 text-xs font-semibold">
            <svg className="w-4 h-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
            </svg>
            Linked student account: {profile.student.matric_number}
          </div>
        )}
      </div>

      {/* Analytics Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-6">
        <div className="rounded-2xl bg-white border border-gray-200/80 p-4 shadow-sm">
          <span className="text-[11px] font-semibold text-brand-secondary uppercase tracking-wider">Total Time Streamed</span>
          <div className="mt-1.5 text-2xl font-extrabold text-brand-dark">{totalHours} hrs</div>
          <p className="mt-0.5 text-xs text-gray-400">Spiritual feeding & teachings</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-200/80 p-4 shadow-sm">
          <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Completed</span>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">{completedCount}</div>
          <p className="mt-0.5 text-xs text-gray-400">Messages finished entirely</p>
        </div>

        <div className="rounded-2xl bg-white border border-gray-200/80 p-4 shadow-sm">
          <span className="text-[11px] font-semibold text-brand-dark uppercase tracking-wider">In Progress</span>
          <div className="mt-1.5 text-2xl font-extrabold text-brand-dark">{inProgressCount}</div>
          <p className="mt-0.5 text-xs text-gray-400">Currently active sermons</p>
        </div>
      </div>

      {/* History List */}
      <div className="rounded-3xl bg-white border border-gray-200/80 p-5 sm:p-6 shadow-sm">
        <h2 className="text-base font-bold text-brand-dark mb-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-brand-dark" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Listening History & Resume Points
        </h2>

        {loading ? (
          <div className="py-12 text-center text-brand-secondary text-xs">Loading listening telemetry...</div>
        ) : progressItems.length === 0 ? (
          <div className="py-12 text-center text-brand-secondary text-xs leading-relaxed">
            No tracked sermon listening activity yet. Start listening to any message in the Church Library to automatically record your spiritual milestones.
          </div>
        ) : (
          <div className="space-y-3.5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
            {progressItems.map(({ sermon, record }) => {
              const place = record.counted ? 0 : resumePoint(record);
              const label = playedLabel(record);
              const inApp = hasStreamableAudio(sermon);
              return (
                <div
                  key={sermon.id}
                  className="rounded-2xl bg-brand-bg/60 border border-gray-200/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-brand-green bg-brand-green/10 px-2 py-0.5 rounded">
                        {sermon.service_type || 'Sermon'}
                      </span>
                      {label && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded">
                          {label}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-brand-dark mt-1.5 truncate">{sermon.title}</h3>
                    <p className="text-xs text-brand-secondary mt-0.5 truncate">
                      {sermon.speaker}
                      {place > 0 && ` • Stopped at ${clock(place)} of ${clock(record.duration)}`}
                    </p>
                  </div>

                  <button
                    onClick={() => (inApp ? void playMessage(sermon) : setActiveSermon(sermon))}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-brand-dark hover:bg-neutral-800 text-white text-xs font-semibold shadow-sm transition-all shrink-0 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    {place > 0 ? 'Continue' : inApp ? 'Play again' : 'Open'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeSermon && (
        <SermonPlayerModal sermon={activeSermon} onClose={() => setActiveSermon(null)} />
      )}
    </div>
  );
};
