import React, { useState } from 'react';
import { seek, usePlayer } from '../../services/audioPlayer';
import { clock } from '../../utils/time';

const spoken = (seconds: number): string => {
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  return [h && `${h} hours`, m && `${m} minutes`, `${whole % 60} seconds`].filter(Boolean).join(' ');
};

/** Drag or tap to move through the message. The time follows the thumb and playing moves on release. */
export const SeekBar: React.FC<{ tone: 'light' | 'dark'; layout?: 'below' | 'inline' }> = ({ tone, layout = 'below' }) => {
  const position = usePlayer((p) => p.position);
  const duration = usePlayer((p) => p.duration);
  const buffered = usePlayer((p) => p.buffered);
  const [dragged, setDragged] = useState<number | null>(null);

  const shown = dragged ?? position;
  const percent = duration ? (shown / duration) * 100 : 0;
  const loaded = duration ? Math.max(percent, (buffered / duration) * 100) : 0;
  const [fill, rail, ahead] =
    tone === 'dark' ? ['#B9DB9D', 'rgba(255,255,255,.18)', 'rgba(255,255,255,.34)'] : ['rgb(var(--line-green))', 'rgb(var(--bg-gray-200))', 'rgb(var(--bg-gray-400))'];
  const text = tone === 'dark' ? 'text-white/75' : 'text-brand-neutral';

  const release = () => {
    if (dragged === null) return;
    seek(dragged);
    setDragged(null);
  };

  const bar = (
    <input
      type="range"
      min={0}
      max={Math.max(1, Math.floor(duration))}
      step={1}
      value={Math.floor(shown)}
      disabled={!duration}
      aria-label="Place in the message"
      aria-valuetext={`${spoken(shown)} of ${spoken(duration)}`}
      className="player-range w-full"
      style={
        {
          '--range-fill': fill,
          '--range-track': `linear-gradient(to right, ${fill} ${percent}%, ${ahead} ${percent}%, ${ahead} ${loaded}%, ${rail} ${loaded}%)`,
        } as React.CSSProperties
      }
      onChange={(event) => setDragged(Number(event.target.value))}
      onPointerUp={release}
      onPointerCancel={() => setDragged(null)}
      onKeyUp={release}
      onBlur={release}
    />
  );
  const left = `-${clock(Math.max(0, duration - shown))}`;

  return layout === 'inline' ? (
    <div className={`flex w-full items-center gap-3 text-xs tabular-nums ${text}`}>
      <span className="w-14 text-right">{clock(shown)}</span>
      {bar}
      <span className="w-14">{left}</span>
    </div>
  ) : (
    <div className="w-full">
      {bar}
      <div className={`mt-0.5 flex justify-between text-xs font-medium tabular-nums ${text}`}>
        <span>{clock(shown)}</span>
        <span>{left}</span>
      </div>
    </div>
  );
};
