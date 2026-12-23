import { getApiBaseUrl } from '../utils/apiConfig';

// Dynamic API Base configuration for Rooted Backend
const API_BASE_URL = getApiBaseUrl();

export interface Sermon {
  id: number;
  title: string;
  series_part?: string;
  date_preached?: string;
  month?: string;
  year?: number;
  service_type: string;
  speaker: string;
  ministration_type?: string;
  duration?: string;
  telegram_audio_url?: string;
  youtube_video_url?: string;
  /** Streamable audio on R2 (audio.gethsemaneglobal.org); null when the message has no R2 audio yet. */
  audio_url?: string | null;
  audio_download_url?: string | null;
  audio_duration_seconds?: number | null;
  /** True once a person has checked and published the message's subtitles. */
  has_subtitles?: boolean;
  subtitle?: string | null;
  sub_part?: string | null;
  thumbnail_url?: string;
  sermon_notes?: string;
  has_video: boolean;
  has_audio: boolean;
  sermon_series_id?: number | null;
  series?: {
    id: number;
    title: string;
    description?: string;
    code?: string | null;
  };
}

/** Length to show: the R2 file's own length when there is one, otherwise Rooted's duration text. */
export const displayDuration = (sermon: Sermon): string | undefined => {
  const secs = sermon.audio_duration_seconds;
  if (hasStreamableAudio(sermon) && typeof secs === 'number' && secs > 0) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  }
  return sermon.duration;
};

/** True when the message has audio we can play inside the app (R2), not just a Telegram link. */
export const hasStreamableAudio = (sermon: Sermon): boolean =>
  typeof sermon.audio_url === 'string' && sermon.audio_url.startsWith('https://');

export interface SermonSeries {
  id: number;
  title: string;
  description?: string;
  sermons_count?: number;
}

export interface SermonMetadata {
  speakers: string[];
  service_types: string[];
  years: number[];
}

export const fetchSermons = async (params: {
  search?: string;
  series_id?: number;
  speaker?: string;
  service_type?: string;
  page?: number;
  per_page?: number;
}): Promise<{ data: Sermon[]; current_page: number; last_page: number; total: number }> => {
  try {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.series_id) query.append('series_id', String(params.series_id));
    if (params.speaker) query.append('speaker', params.speaker);
    if (params.service_type) query.append('service_type', params.service_type);
    if (params.page) query.append('page', String(params.page));
    query.append('per_page', String(params.per_page || 500));

    const response = await fetch(`${API_BASE_URL}/sermons?${query.toString()}`);
    if (!response.ok) {
      throw new Error(`Failed to load sermons: ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    console.warn('Backend API offline or unreachable, returning fallback mock/cached sermons:', error);
    return {
      data: [
        {
          id: 1,
          title: 'Ministering Unto The Lord',
          service_type: 'Graduation Service',
          speaker: 'Apostle David Dauda',
          duration: '01:17:19',
          telegram_audio_url: 'https://t.me/GKNI_Official/92',
          has_audio: true,
          has_video: false,
          date_preached: '2023-11-11',
          month: 'November',
          year: 2023,
        },
        {
          id: 7,
          title: 'How Shall This Be',
          service_type: 'Monthly Contact',
          speaker: 'Apostle David Dauda',
          duration: '02:06:00',
          telegram_audio_url: 'https://t.me/GKNI_Official/198',
          youtube_video_url: 'https://youtu.be/CqOZ2Wy7iG4',
          has_audio: true,
          has_video: true,
          date_preached: '2024-02-29',
          month: 'February',
          year: 2024,
        },
        {
          id: 8,
          title: 'The House of Prayer',
          service_type: 'Monthly Contact',
          speaker: 'Apostle David Dauda',
          duration: '02:57:09',
          telegram_audio_url: 'https://t.me/GKNI_Official/203',
          youtube_video_url: 'https://youtu.be/2Xyk-G2CQYc',
          has_audio: true,
          has_video: true,
          date_preached: '2024-03-28',
          month: 'March',
          year: 2024,
        },
      ],
      current_page: 1,
      last_page: 1,
      total: 3,
    };
  }
};

export const fetchSermonSeries = async (): Promise<SermonSeries[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/sermons/series`);
    if (!response.ok) throw new Error('Failed to fetch series');
    return await response.json();
  } catch (error) {
    console.warn('Using fallback series list:', error);
    return [
      { id: 1, title: 'Dominion Over Territories and Unrighteousness' },
      { id: 2, title: 'I Will Build My Church' },
      { id: 3, title: 'The Faith Of The Fathers' },
    ];
  }
};

export const getSermons = fetchSermons;
export const getSermonSeries = fetchSermonSeries;
