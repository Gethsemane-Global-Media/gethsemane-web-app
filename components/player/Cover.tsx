import React, { useState } from 'react';
import type { Sermon } from '../../services/sermonService';
import { coverFor } from '../../utils/messageCover';

/** A message's cover, or an olive tile with its part number when it has no picture. */
export const Cover: React.FC<{ sermon: Sermon; className?: string }> = ({ sermon, className = '' }) => {
  const picture = coverFor(sermon);
  const [failed, setFailed] = useState<string | null>(null);
  const part = sermon.series_part?.replace(/^PT(\d)/, 'PT $1');

  return (
    <span className={`relative block overflow-hidden bg-[#2B4312] ${className}`} style={{ containerType: 'inline-size' }}>
      {picture && failed !== picture ? (
        <img src={picture} alt="" className="h-full w-full object-cover" onError={() => setFailed(picture)} draggable={false} />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#4F8A12] to-[#22360E] p-[8%] text-center text-white">
          <svg className="w-[34%]" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 19V6l12-3v13M9 19c0 1.1-1.3 2-3 2s-3-.9-3-2 1.300-2 3-2 3 .9 3 2zm12-3c0 1.100-1.300 2-3 2s-3-.9-3-2 1.300-2 3-2 3 .9 3 2z"
            />
          </svg>
          {part && (
            <span className="mt-[4%] font-semibold leading-none" style={{ fontSize: '14cqw' }}>
              {part}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
