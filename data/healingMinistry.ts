/**
 * Every recorded healing of Jesus, in order, from the ministry's own study
 * "The Healings of Jesus". One healing with its parallel accounts per entry.
 */
const HEALINGS: [string, string][] = [
  ['The nobleman’s son', 'John 4:46-53'],
  ['A man with an unclean spirit', 'Mark 1:23-28; Luke 4:33-37'],
  ['Peter’s mother-in-law', 'Matthew 8:14-15; Mark 1:29-31; Luke 4:38-39'],
  ['The sick at evening', 'Matthew 8:16-17; Mark 1:32-34; Luke 4:40-41'],
  ['Cleansing of a leper', 'Matthew 8:1-4; Mark 1:40-45; Luke 5:12-16'],
  ['The paralytic let down through the roof', 'Matthew 9:1-8; Mark 2:1-12; Luke 5:17-26'],
  ['The withered hand', 'Matthew 12:9-13; Mark 3:1-5; Luke 6:6-10'],
  ['Healing power flowing from Him', 'Luke 6:17-19'],
  ['The centurion’s servant', 'Matthew 8:5-13; Luke 7:1-10'],
  ['The widow of Nain’s son', 'Luke 7:11-17'],
  ['The woman with the issue of blood', 'Matthew 9:20-22; Mark 5:25-34; Luke 8:43-48'],
  ['Jairus’ daughter', 'Matthew 9:18-19; Matthew 9:23-26; Mark 5:35-43; Luke 8:49-56'],
  ['Healings in Nazareth', 'Mark 6:4-6'],
  ['Two blind men', 'Matthew 9:27-31'],
  ['A dumb man possessed with a devil', 'Matthew 9:32-34'],
  ['The pool of Bethesda', 'John 5:1-15'],
  ['The man born blind', 'John 9:1-7; John 9:13-38'],
  ['The deaf and mute man', 'Mark 7:31-37'],
  ['The Syrophoenician woman’s daughter', 'Matthew 15:21-28; Mark 7:24-30'],
  ['The multitudes at the Sea of Galilee', 'Matthew 15:29-31'],
  ['The epileptic boy', 'Matthew 17:14-18; Mark 9:14-27; Luke 9:37-43'],
  ['The ten lepers', 'Luke 17:11-19'],
  ['All who touched Him', 'Mark 6:53-56'],
  ['The woman bent double', 'Luke 13:10-17'],
  ['The man with dropsy', 'Luke 14:1-6'],
  ['Blind Bartimaeus', 'Matthew 20:29-34; Mark 10:46-52; Luke 18:35-43'],
  ['Malchus’ ear', 'Luke 22:50-51'],
  ['Healing those who had need', 'Luke 9:11'],
  ['He went about doing good', 'Acts 10:38'],
  ['He healed them all', 'Matthew 4:23-24; Matthew 12:15'],
];

export interface HealingPassage {
  book: string;
  chapter: number;
  from: number;
  to: number;
}

export const HEALING_MINISTRY: { title: string; passages: HealingPassage[] }[] = HEALINGS.map(
  ([title, readings]) => ({
    title,
    passages: readings.split('; ').map((reading) => {
      const [, book, chapter, from, to = from] = reading.match(/^(.+) (\d+):(\d+)(?:-(\d+))?$/)!;
      return { book, chapter: Number(chapter), from: Number(from), to: Number(to) };
    }),
  })
);
