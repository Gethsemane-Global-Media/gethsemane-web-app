// Turns eBible.org's verse-per-line text into the app's Bible files.
//   curl -LO https://ebible.org/Scriptures/engbsb_vpl.zip   (Berean Standard Bible)
//   curl -LO https://ebible.org/Scriptures/engwebp_vpl.zip  (World English Bible)
//   unzip each one, then: node scripts/build-open-bibles.mjs bsb path/to/engbsb_vpl.txt
// The words are kept exactly as eBible.org gives them.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BOOKS =
  'Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalms,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation'.split(',');

const [version, source] = process.argv.slice(2);
if (!version || !source) throw new Error('Usage: node scripts/build-open-bibles.mjs <version> <vpl.txt>');

// The file lists the 66 books in the usual order, whatever codes it uses for them.
const books = new Map();
for (const line of readFileSync(source, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const match = line.match(/^(\S+) (\d+):(\d+)\s*(.*)$/);
  if (!match) throw new Error(`Unexpected line: ${line.slice(0, 80)}`);
  const [, code, chapter, verse, text] = match;
  if (/[{}]/.test(text)) throw new Error(`Braces mark verses in the app's files: ${line.slice(0, 80)}`);
  const words = text.trim();
  if (!words) continue;
  if (!books.has(code)) books.set(code, {});
  const chapters = books.get(code);
  chapters[chapter] = `${chapters[chapter] ? `${chapters[chapter]} ` : ''}{${verse}} ${words}`;
}
if (books.size !== BOOKS.length) throw new Error(`Expected ${BOOKS.length} books, found ${books.size}`);

const folder = new URL(`../public/bible/${version.toLowerCase()}/`, import.meta.url);
mkdirSync(folder, { recursive: true });
[...books.values()].forEach((chapters, i) => {
  const name = BOOKS[i].toLowerCase().replace(/\s+/g, '-');
  writeFileSync(new URL(`${name}.json`, folder), JSON.stringify(chapters));
});
