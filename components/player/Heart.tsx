import React from 'react';
import { setFavourite, useIsFavourite } from '../../services/favourites';
import type { Sermon } from '../../services/sermonService';
import { HeartGlyph } from './icons';

/** Puts a message on the listener's favourites, or takes it off. */
export const HeartButton: React.FC<{ sermon: Sermon; className?: string; onChange?: (on: boolean) => void }> = ({ sermon, className = '', onChange }) => {
  const on = useIsFavourite(sermon.id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Favourite: ${sermon.title}`}
      title={on ? 'Take off your favourites' : 'Add to your favourites'}
      onClick={(event) => {
        event.stopPropagation();
        setFavourite(sermon.id, !on);
        onChange?.(!on);
      }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-current ${className}`}
    >
      <HeartGlyph filled={on} className="h-[22px] w-[22px]" />
    </button>
  );
};
