import React, { useEffect, useState } from 'react';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { BIBLE_VERSIONS, BibleVersion, OPEN_LICENSE } from '../data/bibleVersions';
import { canDownloadBibles, downloadBible, downloadedSize, removeDownloadedBible } from '../services/bibleDownloads';

interface ReferencesPageProps {
  currentVersion: string;
  onBack: () => void;
  onSelectVersion: (version: string) => void;
}

const VersionDownload: React.FC<{ version: BibleVersion }> = ({ version }) => {
  const [size, setSize] = useState<number | null>(null);
  const [share, setShare] = useState<number | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let isOpen = true;
    downloadedSize(version.short)
      .then((bytes) => isOpen && setSize(bytes))
      .catch(() => {});
    return () => {
      isOpen = false;
    };
  }, [version.short]);

  const handleDownload = async () => {
    setHasFailed(false);
    setShare(0);
    try {
      await downloadBible(version.short, setShare);
      setSize(await downloadedSize(version.short));
    } catch (error) {
      console.error('Bible download stopped:', error);
      setHasFailed(true);
    } finally {
      setShare(null);
    }
  };

  const handleRemove = async () => {
    await removeDownloadedBible(version.short);
    setSize(null);
  };

  if (share !== null) {
    const percent = Math.round(share * 100);
    return (
      <div className="mt-3" role="status">
        <div className="h-1.5 rounded-full bg-reader-border overflow-hidden">
          <div className="h-full bg-reader-accent transition-all" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-reader-muted">Downloading, {percent}%</p>
      </div>
    );
  }
  if (size !== null) {
    return (
      <p className="mt-2 text-sm text-reader-muted">
        On this device, {(size / 1_000_000).toFixed(1)} MB.{' '}
        <button onClick={handleRemove} className="font-semibold text-reader-accent underline cursor-pointer">
          Remove download
        </button>
      </p>
    );
  }
  return (
    <>
      <button
        onClick={handleDownload}
        className="mt-3 inline-flex items-center gap-2 rounded-full border border-reader-border px-4 py-2 text-sm font-semibold text-reader-accent cursor-pointer"
      >
        <DownloadIcon size={16} />
        <span>{hasFailed ? 'Try again' : 'Download for offline'}</span>
      </button>
      {hasFailed && (
        <p className="mt-2 text-sm text-reader-muted" role="alert">
          The download stopped. Check your connection. The books you have are kept.
        </p>
      )}
    </>
  );
};

const ReferencesPage: React.FC<ReferencesPageProps> = ({ currentVersion, onBack, onSelectVersion }) => (
  <div className="flex-grow flex flex-col h-full bg-reader-bg text-reader-text">
    <header className="relative flex items-center justify-center h-16 shrink-0 px-4">
      <button onClick={onBack} className="absolute left-4 text-reader-accent p-1 cursor-pointer" aria-label="Go back">
        <ChevronLeftIcon size={28} />
      </button>
      <h1 className="text-xl font-medium">Bible versions</h1>
    </header>

    <main className="flex-grow overflow-y-auto px-6 pb-36 pt-4 lg:pb-12">
      <ul className="space-y-3">
        {BIBLE_VERSIONS.map((version) => {
          const isCurrent = version.short === currentVersion;
          return (
            <li key={version.short} className={`rounded-card-md border bg-reader-surface p-5 ${isCurrent ? 'border-reader-accent' : 'border-reader-border'}`}>
              <button
                onClick={() => onSelectVersion(version.short)}
                aria-current={isCurrent || undefined}
                className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span>
                  <span className="block text-lg font-bold">{version.short}</span>
                  <span lang={version.language} className="block text-base text-reader-muted">{version.long}</span>
                </span>
                {isCurrent && <span className="text-sm font-semibold text-reader-accent">Reading</span>}
              </button>
              {version.downloadable && canDownloadBibles() && <VersionDownload version={version} />}
              {version.copyright && (
                <p className="mt-3 text-xs leading-relaxed text-reader-muted">
                  {version.copyright} “Biblica” is a trademark registered in the United States Patent and Trademark Office by Biblica, Inc. Shared under{' '}
                  <a href={OPEN_LICENSE} target="_blank" rel="noreferrer" className="underline">
                    CC BY-SA 4.0
                  </a>
                  .
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  </div>
);

export default ReferencesPage;
