import React, { useEffect } from 'react';
import ShareModal from '../ShareModal';
import { hasStreamableAudio, type Sermon } from '../../services/sermonService';
import { closeShareCard, prepareShare, shareSermon, shareText, useShareCard } from '../../services/shareSermon';
import { Notice, Overlay } from '../Notice';
import { ShareGlyph } from './icons';

/** Sends a sermon to someone outside the app. Shows a label unless iconOnly. */
export const ShareButton: React.FC<{ sermon: Sermon; className?: string; iconOnly?: boolean }> = ({ sermon, className = '', iconOnly = false }) => {
  useEffect(() => prepareShare(sermon), [sermon]);
  if (!hasStreamableAudio(sermon)) return null;
  return (
    <button
      type="button"
      aria-label={iconOnly ? 'Share this sermon' : undefined}
      title="Share this sermon"
      onClick={() => void shareSermon(sermon)}
      className={className}
    >
      <ShareGlyph className={iconOnly ? 'h-6 w-6' : 'h-[18px] w-[18px]'} />
      {!iconOnly && 'Share'}
    </button>
  );
};

/** The share card for devices without their own share sheet. Sits outside the pages and the player. */
export const ShareCard: React.FC = () => {
  const card = useShareCard();

  // Leaving the page takes the card with it.
  useEffect(() => closeShareCard, []);

  if (!card) return null;
  const { sermon, link } = card;
  if (!link) {
    return (
      <Notice title="The link couldn’t be made" onClose={closeShareCard} actions={[{ label: 'Try again', onPress: () => { closeShareCard(); void shareSermon(sermon); } }]}>
        Check your connection, then try again.
      </Notice>
    );
  }
  return (
    <Overlay>
      <ShareModal
        onClose={closeShareCard}
        shareUrl={link}
        title={sermon.title}
        caption={sermon.speaker}
        copyText={`${shareText(sermon)}\n${link}`}
        copyLinkOnly
        scanLabel="Scan to listen"
        scanNote="Anyone with the link can play this sermon. They don’t need an account."
      />
    </Overlay>
  );
};
