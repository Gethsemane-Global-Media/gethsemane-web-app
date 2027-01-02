// Counts the words and verses in every KJV chapter, so reading plans can be
// planned by time. Running it again moves the days of plans people are reading now
// (the group plan "New Testament in 3 Months" runs to 31 March 2027), even for a few
// words' difference, so the counts from before the January 2027 text repair are kept:
//   node scripts/build-bible-stats.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../public/bible/kjv/', import.meta.url);
const title = (file) =>
  file
    .replace('.json', '')
    .split('-')
    .map((word) => (word === 'of' ? word : word[0].toUpperCase() + word.slice(1)))
    .join(' ');

const words = {};
const verses = {};
for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
  const chapters = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
  const count = Object.keys(chapters).length;
  const texts = Array.from({ length: count }, (_, i) => chapters[String(i + 1)]);
  words[title(file)] = texts.map((text) => text.replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean).length);
  verses[title(file)] = texts.map((text) =>
    Math.max(...[...text.matchAll(/\{(?:\d+:)?(\d+)\}/g)].map((match) => Number(match[1])))
  );
}

const table = (data) =>
  Object.entries(data)
    .map(([book, list]) => `  '${book}': [${list.join(',')}],`)
    .join('\n');

writeFileSync(
  new URL('../data/bibleStats.ts', import.meta.url),
  `// Made by scripts/build-bible-stats.mjs from the KJV text. Do not edit by hand.

/** Words in each chapter; index 0 is chapter 1. */
export const CHAPTER_WORDS: Record<string, number[]> = {
${table(words)}
};

/** Verses in each chapter; index 0 is chapter 1. */
export const CHAPTER_VERSES: Record<string, number[]> = {
${table(verses)}
};
`
);
