/**
 * The whole Bible in the order the events happened, chapter by chapter.
 *
 * Kings and Chronicles, the prophets and the four Gospels are read side by side.
 * Psalms with a historical heading sit at that event; the others sit in the
 * period they fit best. The dates of some books (Job, Joel, Obadiah and a few
 * letters) are debated, so this is one sound arrangement rather than the only one.
 *
 * Each line is one period: a name, then its readings.
 */
const PERIODS: [string, string][] = [
  ['In the beginning', 'Genesis 1-11; Job 1-42'],
  ['The patriarchs', 'Genesis 12-50'],
  ['Out of Egypt', 'Exodus 1-40; Leviticus 1-27; Numbers 1-14; Psalms 90; Numbers 15-36; Deuteronomy 1-34'],
  ['The promised land', 'Joshua 1-24; Judges 1-21; Ruth 1-4'],
  [
    'Samuel, Saul and young David',
    '1 Samuel 1-16; Psalms 8; Psalms 19; Psalms 23; Psalms 29; 1 Samuel 17-19; Psalms 59; 1 Samuel 20-21; Psalms 34; Psalms 56; 1 Samuel 22; Psalms 52; Psalms 57; Psalms 142; 1 Samuel 23; Psalms 54; Psalms 63; 1 Samuel 24-26; Psalms 7; Psalms 11; Psalms 17; Psalms 35; Psalms 64; Psalms 120; Psalms 140-141; 1 Samuel 27-31; 1 Chronicles 10',
  ],
  [
    'King David',
    '2 Samuel 1-4; 1 Chronicles 1-9; 2 Samuel 5; 1 Chronicles 11-14; 2 Samuel 6; 1 Chronicles 15-16; Psalms 15; Psalms 24; Psalms 68; Psalms 96; Psalms 105-106; Psalms 132; 2 Samuel 7; 1 Chronicles 17; Psalms 2; Psalms 16; Psalms 110; 2 Samuel 8-9; 1 Chronicles 18; Psalms 60; Psalms 108; 2 Samuel 10; 1 Chronicles 19; Psalms 20-21; Psalms 144; 2 Samuel 11-12; 1 Chronicles 20; Psalms 51; Psalms 32; Psalms 6; Psalms 38-39; Psalms 41; 2 Samuel 13-15; Psalms 3-5; Psalms 13; Psalms 27-28; Psalms 31; Psalms 55; Psalms 61-62; Psalms 69-70; Psalms 86; Psalms 143; 2 Samuel 16-18; Psalms 22; Psalms 25-26; Psalms 40; Psalms 42-43; Psalms 71; Psalms 84; 2 Samuel 19-22; Psalms 18; 2 Samuel 23-24; 1 Chronicles 21-22; Psalms 30; 1 Chronicles 23-26; Psalms 9-10; Psalms 12; Psalms 14; Psalms 33; Psalms 36-37; Psalms 53; Psalms 58; Psalms 65; Psalms 101; Psalms 103-104; Psalms 109; Psalms 122; Psalms 124; Psalms 131; Psalms 133; Psalms 138-139; Psalms 145; 1 Chronicles 27-29',
  ],
  [
    'Solomon and the temple',
    '1 Kings 1-2; 2 Chronicles 1; 1 Kings 3-4; Psalms 45; Psalms 72; Song of Solomon 1-8; Proverbs 1-24; 1 Kings 5-7; 2 Chronicles 2-4; 1 Kings 8; 2 Chronicles 5-7; Psalms 47; Psalms 50; Psalms 81; Psalms 100; Psalms 127-128; Psalms 134-136; 1 Kings 9; 2 Chronicles 8; Proverbs 25-31; Psalms 49; Psalms 73; Psalms 78; Psalms 88; Psalms 91-95; Psalms 97-99; 1 Kings 10-11; 2 Chronicles 9; Ecclesiastes 1-12',
  ],
  [
    'The divided kingdom',
    '1 Kings 12-14; 2 Chronicles 10-12; 1 Kings 15; 2 Chronicles 13-16; 1 Kings 16-21; 2 Chronicles 17; 1 Kings 22; 2 Chronicles 18-20; Psalms 82-83; 2 Kings 1-8; 2 Chronicles 21; 2 Kings 9-11; 2 Chronicles 22-23; 2 Kings 12-13; 2 Chronicles 24; Joel 1-3; 2 Kings 14; 2 Chronicles 25; Jonah 1-4; Amos 1-9; 2 Kings 15; 2 Chronicles 26; Isaiah 1-6; 2 Chronicles 27; Hosea 1-14; Micah 1-7; 2 Kings 16; 2 Chronicles 28; Isaiah 7-12; 2 Kings 17; Isaiah 13-27',
  ],
  [
    'Hezekiah to Josiah',
    '2 Chronicles 29-31; Isaiah 28-35; 2 Kings 18-19; Isaiah 36-37; Psalms 46; Psalms 48; Psalms 75-76; 2 Kings 20; 2 Chronicles 32; Isaiah 38-66; 2 Kings 21; 2 Chronicles 33; Nahum 1-3; 2 Kings 22; 2 Chronicles 34; Zephaniah 1-3; Jeremiah 1-6; 2 Kings 23; 2 Chronicles 35',
  ],
  [
    'The fall of Jerusalem',
    'Habakkuk 1-3; Jeremiah 26; Jeremiah 7-20; Jeremiah 22-23; Jeremiah 25; Jeremiah 35-36; Jeremiah 45-49; Daniel 1-2; 2 Kings 24; Jeremiah 24; Jeremiah 27-29; Jeremiah 50-51; Daniel 3; Ezekiel 1-24; Jeremiah 21; Jeremiah 34; Jeremiah 30-33; Jeremiah 37-38; 2 Kings 25; 2 Chronicles 36; Jeremiah 39; Jeremiah 52; Lamentations 1-5; Psalms 74; Psalms 77; Psalms 79-80; Psalms 89; Obadiah 1; Jeremiah 40-44',
  ],
  [
    'Exile in Babylon',
    'Psalms 137; Ezekiel 25-48; Daniel 4; Daniel 7-8; Daniel 5; Daniel 9; Daniel 6; Psalms 102; Psalms 123; Psalms 130; Daniel 10-12',
  ],
  [
    'The return',
    'Ezra 1; Psalms 126; Ezra 2-4; Psalms 85; Psalms 87; Psalms 107; Haggai 1-2; Zechariah 1-8; Ezra 5-6; Psalms 66-67; Psalms 111-118; Psalms 129; Zechariah 9-14; Esther 1-10; Ezra 7-10; Psalms 1; Psalms 119; Nehemiah 1-13; Psalms 44; Psalms 121; Psalms 125; Psalms 146-150; Malachi 1-4',
  ],
  ['The birth of Jesus', 'Luke 1; John 1; Matthew 1; Luke 2; Matthew 2'],
  [
    'Jesus in Galilee',
    'Matthew 3; Mark 1; Luke 3; Matthew 4; Luke 4; John 2-4; Matthew 8; Mark 2; Luke 5; John 5; Matthew 12; Mark 3; Luke 6; Matthew 5-7; Matthew 11; Luke 7; Matthew 13; Mark 4; Luke 8; Mark 5; Matthew 9-10; Matthew 14; Mark 6; Luke 9; John 6; Matthew 15; Mark 7; Matthew 16; Mark 8; Matthew 17; Mark 9; Matthew 18',
  ],
  [
    'On the way to Jerusalem',
    'John 7-10; Luke 10-17; John 11; Luke 18; Matthew 19; Mark 10; Matthew 20; Luke 19',
  ],
  [
    'The cross and the empty tomb',
    'Matthew 21; Mark 11; John 12; Matthew 22; Mark 12; Matthew 23; Luke 20-21; Mark 13; Matthew 24-25; Matthew 26; Mark 14; Luke 22; John 13-17; Matthew 27; Mark 15; Luke 23; John 18-19; Matthew 28; Mark 16; Luke 24; John 20-21',
  ],
  [
    'The early church',
    'Acts 1-12; James 1-5; Acts 13-14; Galatians 1-6; Acts 15-17; 1 Thessalonians 1-5; 2 Thessalonians 1-3; Acts 18-19; 1 Corinthians 1-16; 2 Corinthians 1-13; Romans 1-16; Acts 20-28',
  ],
  [
    'Letters and the last things',
    'Colossians 1-4; Philemon 1; Ephesians 1-6; Philippians 1-4; 1 Timothy 1-6; Titus 1-3; 1 Peter 1-5; Hebrews 1-13; 2 Timothy 1-4; 2 Peter 1-3; Jude 1; 1 John 1-5; 2 John 1; 3 John 1; Revelation 1-22',
  ],
];

export interface OrderedChapter {
  book: string;
  chapter: number;
  period: string;
}

export const CHRONOLOGICAL_CHAPTERS: OrderedChapter[] = PERIODS.flatMap(([period, readings]) =>
  readings.split('; ').flatMap((reading) => {
    const space = reading.lastIndexOf(' ');
    const book = reading.slice(0, space);
    const [first, last = first] = reading.slice(space + 1).split('-').map(Number);
    return Array.from({ length: last - first + 1 }, (_, i) => ({ book, chapter: first + i, period }));
  })
);
