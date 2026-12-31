export interface BibleVersion {
  id: string;
  short: string;
  long: string;
  /** Only versions we may give out in full can be downloaded for offline reading. */
  downloadable?: boolean;
  /** Language code, for versions that are not in English. */
  language?: string;
  /** Copyright notice the license asks us to show. */
  copyright?: string;
}

export const OPEN_LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const BIBLE_VERSIONS: BibleVersion[] = [
  { id: 'de4e12af7f28f599-01', short: 'KJV', long: 'King James Version', downloadable: true },
  { id: 'engbsb', short: 'BSB', long: 'Berean Standard Bible', downloadable: true },
  { id: 'engwebp', short: 'WEB', long: 'World English Bible', downloadable: true },
  { id: '06125adad2d5898a-01', short: 'AMP', long: 'Amplified Bible' },
  { id: '13a726d4c7526a0b-01', short: 'NLT', long: 'New Living Translation' },
  {
    id: 'yor',
    short: 'YORUBA',
    long: 'Bíbélì Mímọ́ ní Èdè Yorùbá Òde-Òní',
    downloadable: true,
    language: 'yo',
    copyright: 'Biblica® Open Yoruba Contemporary Bible™. Copyright © 2009, 2017 by Biblica, Inc.',
  },
  {
    id: 'hausa',
    short: 'HAUSA',
    long: 'Littafi Mai Tsarki, Sabon Rai Don Kowa',
    downloadable: true,
    language: 'ha',
    copyright: 'Biblica® Open Hausa Contemporary Bible™. Copyright © 2009, 2020 by Biblica, Inc.',
  },
  {
    id: 'ibo',
    short: 'IGBO',
    long: 'Baịbụlụ Nsọ nʼIgbo Ndị Ugbu a',
    downloadable: true,
    language: 'ig',
    copyright: 'Biblica® Open Igbo Contemporary Bible™. Copyright © 1980, 1988, 2019, 2020 by Biblica, Inc.',
  },
];

export const versionLanguage = (short: string): string =>
  BIBLE_VERSIONS.find((version) => version.short === short)?.language ?? 'en';
