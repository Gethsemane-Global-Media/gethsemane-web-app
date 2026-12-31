export interface BibleVersion {
  id: string;
  short: string;
  long: string;
  /** Only versions we may give out in full can be downloaded for offline reading. */
  downloadable?: boolean;
}

export const BIBLE_VERSIONS: BibleVersion[] = [
  { id: 'de4e12af7f28f599-01', short: 'KJV', long: 'King James Version', downloadable: true },
  { id: 'engbsb', short: 'BSB', long: 'Berean Standard Bible', downloadable: true },
  { id: 'engwebp', short: 'WEB', long: 'World English Bible', downloadable: true },
  { id: '06125adad2d5898a-01', short: 'AMP', long: 'Amplified Bible' },
  { id: '13a726d4c7526a0b-01', short: 'NLT', long: 'New Living Translation' },
];
