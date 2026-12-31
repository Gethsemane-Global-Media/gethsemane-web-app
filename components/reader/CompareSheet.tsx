import React, { useEffect, useState } from 'react';
import { Bookmark } from '../../types';
import { BIBLE_VERSIONS } from '../../data/bibleVersions';
import { getChapterText, parseChapterText } from '../../data/bibleTextManager';
import { formatVerses } from '../../utils/verses';
import { Sheet } from './Sheet';

/** The selected verses in every version. */
export const CompareSheet: React.FC<{ verses: Bookmark[]; onClose: () => void }> = ({ verses, onClose }) => {
  const [texts, setTexts] = useState<Record<string, { verse: number; text: string }[] | null>>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isOpen = true;
    const wanted = new Set(verses.map((verse) => verse.verse));
    Promise.all(
      BIBLE_VERSIONS.map(async ({ short }) => {
        const chapter = parseChapterText(await getChapterText(short, verses[0].book, verses[0].chapter));
        // A chapter that could not load comes back as a single message, not as verses.
        return [short, chapter.length > 1 ? chapter.filter((item) => wanted.has(item.verse)) : null] as const;
      })
    ).then((entries) => {
      if (!isOpen) return;
      setTexts(Object.fromEntries(entries));
      setIsLoading(false);
    });
    return () => {
      isOpen = false;
    };
  }, [verses]);

  return (
    <Sheet title={formatVerses(verses)} onClose={onClose}>
      {isLoading ? (
        <p className="py-8 text-center text-reader-muted">Loading versions…</p>
      ) : (
        <div className="space-y-6">
          {BIBLE_VERSIONS.map(({ short, long, language }) => (
            <article key={short}>
              <h3 className="text-sm font-semibold text-reader-accent">
                {short} <span lang={language} className="font-normal text-reader-muted">{long}</span>
              </h3>
              <div className="mt-2 space-y-2 leading-relaxed">
                {texts[short]?.length ? (
                  texts[short]?.map(({ verse, text }) => (
                    <p key={verse}>
                      {verses.length > 1 && <sup className="mr-1 text-reader-muted">{verse}</sup>}
                      <span lang={language}>{text}</span>
                    </p>
                  ))
                ) : (
                  <p className="text-reader-muted">
                    {texts[short] ? 'This version doesn’t include this verse.' : 'This version isn’t available right now.'}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </Sheet>
  );
};
