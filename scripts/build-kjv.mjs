// Turns eBible.org's King James Version (1769 text, public domain) into the app's Bible files.
//   curl -LO https://ebible.org/Scriptures/eng-kjv2006_usfm.zip
//   unzip it, then: node scripts/build-kjv.mjs path/to/folder
// Words the translators added stay in [brackets]. Psalm titles and notes are left out.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOOKS =
  'Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalms,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation'.split(',');
const VERSES = 31102;

const [source] = process.argv.slice(2);
if (!source) throw new Error('Usage: node scripts/build-kjv.mjs <folder with .usfm files>');

const files = readdirSync(source).filter((name) => /^\d\d-.*\.usfm$/.test(name) && !/^\d\d-FRT/.test(name)).sort();
if (files.length !== BOOKS.length) throw new Error(`Expected ${BOOKS.length} books, found ${files.length}`);

const clean = (text) =>
  text
    .replace(/\\\+?add /g, '[')
    .replace(/\\\+?add\*/g, ']')
    .replace(/\\\+?[a-z]+\d*(\*| |(?=\n)|$)/g, '')
    .replace(/¶/g, '')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'Ae')
    .replace(/\s+/g, ' ')
    .replace(/\[ /g, '[')
    .replace(/ \]/g, ']')
    .trim();

let total = 0;
files.forEach((file, i) => {
  const text = readFileSync(join(source, file), 'utf8')
    .replace(/\\(f|x) [\s\S]*?\\\1\*/g, '')
    .replace(/\\(\+?)w ([^|\\]*)\|[^\\]*\\\1w\*/g, '$2');
  const chapters = {};
  for (const part of text.split(/^\\c /m).slice(1)) {
    const chapter = parseInt(part, 10);
    const verses = part.split(/\\v (?=\d)/).slice(1).map((verse) => {
      // A psalm title, heading or colophon between verses is not part of the verse.
      const [, number, words] = verse.replace(/^\\(d|s\d?|ms\d?|mr|r|qa|sp|cl) .*$/gm, '').match(/^(\d+) ([\s\S]*)$/);
      const cleaned = clean(words);
      if (!cleaned || /[{}\\|]/.test(cleaned)) throw new Error(`${file} ${chapter}:${number}: ${cleaned.slice(0, 80)}`);
      return `{${number}} ${cleaned}`;
    });
    total += verses.length;
    chapters[chapter] = verses.join(' ');
  }
  const name = BOOKS[i].toLowerCase().replace(/\s+/g, '-');
  writeFileSync(new URL(`../public/bible/kjv/${name}.json`, import.meta.url), JSON.stringify(chapters));
});
if (total !== VERSES) throw new Error(`Expected ${VERSES} verses, wrote ${total}`);
console.log(`${files.length} books, ${total} verses`);
