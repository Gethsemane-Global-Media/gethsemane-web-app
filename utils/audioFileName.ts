import type { Sermon } from '../services/sermonService';

const clean = (text: string): string =>
  text
    .replace(/&/g, 'and')
    .replace(/[—–]/g, '-')
    .replace(/\s*:\s*/g, ' - ')
    .replace(/\bPT (\d+)/g, 'PT$1')
    .replace(/[\\/*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[ .-]+|[ .-]+$/g, '');

/** The same short name Rooted gives the file: "POP PT7 - Warring With Prophecy PT4.mp3". */
export const audioFileName = (sermon: Sermon): string => {
  const saved = sermon.file_name?.trim();
  const code = sermon.series?.code?.trim();
  const part = sermon.series_part?.trim().replace(/^day\s*/i, 'D').replace(/^(?:pt|part)?\s*(?=\d)/i, 'PT') ?? '';
  const subtitle = [sermon.subtitle?.replace(/^\((.*)\)$/, '$1'), sermon.sub_part].filter(Boolean).join(' ');
  const head = [code, part].filter(Boolean).join(' ');
  const name = saved || (code ? [head, clean(subtitle)].filter(Boolean).join(' - ') : clean(sermon.title)) || 'Message';
  return `${name.replace(/\.(mp3|m4a|aac)$/i, '').slice(0, 140)}.${/\.(m4a|aac)$/i.exec(sermon.audio_url ?? '')?.[1] ?? 'mp3'}`;
};
