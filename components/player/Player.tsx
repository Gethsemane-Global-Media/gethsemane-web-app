import React, { useEffect } from 'react';
import {
  BACK_SECONDS,
  FORWARD_SECONDS,
  adoptNewerPlace,
  closePlayer,
  getPlayer,
  restoreLast,
  skip,
  togglePlay,
} from '../../services/audioPlayer';
import { pullFavourites } from '../../services/favourites';
import { isGuest } from '../../services/guest';
import { Sermon } from '../../services/sermonService';
import { pullProgress } from '../../services/listeningStore';
import { sendReports } from '../../services/reports';
import { FullPlayer } from './FullPlayer';
import { MiniPlayer } from './MiniPlayer';
import { ReportSheet } from './Report';
import { ShareCard } from './Share';

interface Props {
  /** Goes to a message's own page, where its notes are. Left out for a guest, who is already there. */
  onOpenNotes?: (sermon: Sermon) => void;
}

/** The player for the signed-in part of the app and for a shared sermon. Sits outside the pages, so it stays while they change. */
const Player: React.FC<Props> = ({ onOpenNotes }) => {
  useEffect(() => {
    // A guest has no account to bring anything in from.
    if (isGuest()) return () => closePlayer(false);
    void pullFavourites();
    void sendReports();
    void restoreLast()
      .then(pullProgress)
      .then(adoptNewerPlace);
    const onFocus = () => {
      if (document.visibilityState === 'visible' && getPlayer().status !== 'playing') void pullProgress().then(adoptNewerPlace);
    };
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      closePlayer(false);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { sermon, expanded, status } = getPlayer();
      if (!sermon || (!expanded && status !== 'playing') || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="menu"]')) return;
      if (event.key === ' ' && !target.closest('button, a')) togglePlay();
      else if (event.key === 'ArrowLeft') skip(-BACK_SECONDS);
      else if (event.key === 'ArrowRight') skip(FORWARD_SECONDS);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <MiniPlayer onOpenNotes={onOpenNotes} />
      <FullPlayer onOpenNotes={onOpenNotes} />
      <ShareCard />
      <ReportSheet />
    </>
  );
};

export default Player;
