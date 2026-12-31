import { Bookmark } from '../types';

/** "3-5, 8" */
export const formatVerseNumbers = (numbers: number[]): string => {
  const ranges: [number, number][] = [];
  for (const number of [...numbers].sort((a, b) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last && number === last[1] + 1) last[1] = number;
    else ranges.push([number, number]);
  }
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(', ');
};

/** "John 3:16-17", for verses of one chapter. */
export const formatVerses = (verses: Bookmark[]): string =>
  verses.length === 0
    ? ''
    : `${verses[0].book} ${verses[0].chapter}:${formatVerseNumbers(verses.map((verse) => verse.verse))}`;

export const quoteVerses = (verses: Bookmark[], version: string): string =>
  `“${verses.map((verse) => verse.text).join(' ')}” ${formatVerses(verses)} ${version}`;
