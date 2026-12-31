import type { CSSProperties } from 'react';
import type { HighlightColor } from '../types';

export interface ReaderTheme {
  id: string;
  name: string;
  dark?: boolean;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}

export const READER_THEMES: ReaderTheme[] = [
  { id: 'gethsemane', name: 'Gethsemane', bg: '#F9FFF5', surface: '#FFFFFF', text: '#3F7800', muted: '#784814', accent: '#3F7800', border: '#DFE8D8' },
  { id: 'paper', name: 'Paper', bg: '#FFFFFF', surface: '#F4F5F7', text: '#1B1F27', muted: '#5F6673', accent: '#2F6B12', border: '#E3E6EB' },
  { id: 'sepia', name: 'Sepia', bg: '#F6ECD9', surface: '#FFF8EA', text: '#45331F', muted: '#765B3C', accent: '#8A4B12', border: '#E4D5B8' },
  { id: 'sky', name: 'Sky', bg: '#EEF5FC', surface: '#FFFFFF', text: '#1C3147', muted: '#4F6680', accent: '#1F62A8', border: '#D3E2F1' },
  { id: 'rose', name: 'Rose', bg: '#FDF1F3', surface: '#FFFFFF', text: '#46222C', muted: '#85545F', accent: '#A8324F', border: '#F2D8DD' },
  { id: 'lavender', name: 'Lavender', bg: '#F4F1FB', surface: '#FFFFFF', text: '#2F2746', muted: '#655A82', accent: '#6B46B5', border: '#E0D8F1' },
  { id: 'dusk', name: 'Dusk', dark: true, bg: '#202836', surface: '#2B3546', text: '#E3E8F0', muted: '#A3AEC0', accent: '#8FC1F0', border: '#3A4659' },
  { id: 'garden', name: 'Garden night', dark: true, bg: '#14210F', surface: '#1F3018', text: '#E2EBDA', muted: '#A3B596', accent: '#9FD06D', border: '#304526' },
  { id: 'midnight', name: 'Midnight', dark: true, bg: '#000000', surface: '#19191B', text: '#D6D6D6', muted: '#9A9A9F', accent: '#E0B25C', border: '#2C2C2F' },
];

export const themeVariables = (theme: ReaderTheme): CSSProperties =>
  ({
    '--reader-bg': theme.bg,
    '--reader-surface': theme.surface,
    '--reader-text': theme.text,
    '--reader-muted': theme.muted,
    '--reader-accent': theme.accent,
    '--reader-on-accent': theme.dark ? '#10140C' : '#FFFFFF',
    '--reader-border': theme.border,
    '--reader-highlight': theme.dark ? '34%' : '62%',
    colorScheme: theme.dark ? 'dark' : 'light',
  }) as CSSProperties;

export const HIGHLIGHT_COLORS: Record<HighlightColor, { name: string; value: string }> = {
  yellow: { name: 'Yellow', value: '#FFE14D' },
  green: { name: 'Green', value: '#8EE07A' },
  blue: { name: 'Blue', value: '#7CC8FF' },
  pink: { name: 'Pink', value: '#FF9EC4' },
  orange: { name: 'Orange', value: '#FFB45C' },
};

/** The same highlight, softer on dark schemes so the words stay easy to read. */
export const highlightBackground = (color: HighlightColor): string =>
  `color-mix(in srgb, ${HIGHLIGHT_COLORS[color].value} var(--reader-highlight), transparent)`;
