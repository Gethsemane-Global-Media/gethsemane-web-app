import { getApiBaseUrl } from '../utils/apiConfig';

// Dynamic API Base configuration for Rooted Backend
const API_BASE_URL = getApiBaseUrl();

/** The last library this device loaded, shown while Rooted can't be reached. */
export const LIBRARY_CACHE_KEY = 'rooted_sermons_library_cache';
export const SERIES_CACHE_KEY = 'rooted_sermon_series_cache';

export interface SermonSection {
  title: string;
  start_seconds?: number | null;
  end_seconds?: number | null;
  summary?: string | null;
}

export interface SermonAnswer {
  question: string;
  answer: string;
  start_seconds?: number | null;
}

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
  audio_size_bytes?: number | null;
  audio_mime_type?: string | null;
  /** The file's short name, when Rooted has its own for it. */
  file_name?: string | null;
  /** True once a person has checked and published the message's subtitles. */
  has_subtitles?: boolean;
  subtitle?: string | null;
  sub_part?: string | null;
  thumbnail_url?: string;
  sermon_notes?: string | null;
  /** Published study content from Rooted (hidden by API until study_status === 'published'). */
  study_status?: 'none' | 'draft' | 'published';
  summary?: string | null;
  study_notes?: string | null;
  sections?: SermonSection[] | null;
  teaches?: string[] | null;
  questions_answered?: string[] | null;
  answers?: SermonAnswer[] | null;
  scripture_references?: string[] | null;
  topics?: string[] | null;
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
    console.warn('Rooted is unreachable, using the library saved on this device:', error);
    let data: Sermon[] = [];
    try {
      data = JSON.parse(localStorage.getItem(LIBRARY_CACHE_KEY) || '[]');
    } catch {
      // Nothing saved yet.
    }
    if (params.series_id) data = data.filter((sermon) => sermon.series?.id === params.series_id);
    return { data, current_page: 1, last_page: 1, total: data.length };
  }
};

/** One message, or the copy saved on this device while Rooted can't be reached. */
export const fetchSermon = async (id: number): Promise<Sermon | null> => {
  try {
    const response = await fetch(`${API_BASE_URL}/sermons/${id}`, { headers: { Accept: 'application/json' } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Failed to load the message: ${response.status}`);
    return await response.json();
  } catch {
    return (await fetchSermons({})).data.find((sermon) => sermon.id === id) ?? null;
  }
};

export const fetchSermonSeries = async (): Promise<SermonSeries[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/sermons/series`);
    if (!response.ok) throw new Error('Failed to fetch series');
    return await response.json();
  } catch (error) {
    console.warn('Rooted is unreachable, using the series saved on this device:', error);
    try {
      return JSON.parse(localStorage.getItem(SERIES_CACHE_KEY) || '[]');
    } catch {
      return [];
    }
  }
};

export const getSermons = fetchSermons;
export const getSermonSeries = fetchSermonSeries;
