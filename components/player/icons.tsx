import React from 'react';

type IconProps = { className?: string };

const Stroke: React.FC<IconProps & { children: React.ReactNode }> = ({ className = 'w-6 h-6', children }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const PlayGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7.5 4.6v14.8c0 .8.9 1.3 1.6.8l11-7.4c.6-.4.6-1.2 0-1.6l-11-7.4c-.7-.5-1.6 0-1.6.8z" />
  </svg>
);

export const PauseGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="5.5" y="4" width="4.5" height="16" rx="1.4" />
    <rect x="14" y="4" width="4.5" height="16" rx="1.4" />
  </svg>
);

/** A page with lines of writing: the message's notes. */
export const NotesGlyph: React.FC<IconProps> = ({ className }) => (
  <Stroke className={className}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Stroke>
);

export const NextGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M5 5.6v12.8c0 .8.9 1.3 1.6.8l9.4-6.4c.6-.4.6-1.2 0-1.6L6.6 4.8C5.9 4.3 5 4.8 5 5.6z" />
    <rect x="17" y="4.5" width="2.6" height="15" rx="1.1" />
  </svg>
);

export const PreviousGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <NextGlyph className={`${className} rotate-180`} />
);

/** A turning arrow with the number of seconds inside it. */
export const SkipGlyph: React.FC<IconProps & { seconds: number; back?: boolean }> = ({
  className = 'w-8 h-8',
  seconds,
  back = false,
}) => (
  <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={back ? 'translate(32 0) scale(-1 1)' : undefined}
    >
      <path d="M16 5.5a11.5 11.5 0 1 0 11.5 11.5" />
      <path d="M15 1.8l4.2 3.7L15 9.2" />
    </g>
    <text x="16" y="20.8" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
      {seconds}
    </text>
  </svg>
);

export const ChevronDownGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M6 9l6 6 6-6" />
  </Stroke>
);

export const CloseGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Stroke>
);

export const MoonGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
  </Stroke>
);

export const SubtitlesGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M7 11h4M14 11h3M7 15h2M12 15h5" />
  </Stroke>
);

export const ListGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Stroke>
);

export const VolumeGlyph: React.FC<IconProps & { muted?: boolean }> = ({ muted, ...props }) => (
  <Stroke {...props}>
    <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4z" />
    {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
  </Stroke>
);

export const ExpandGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
  </Stroke>
);

export const CheckGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Stroke>
);

export const Spinner: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <span
    className={`${className} inline-block rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin`}
    aria-hidden="true"
  />
);

export const DownloadGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 19.5h14" />
  </Stroke>
);

/** Kept on this device. */
export const OnDeviceGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="currentColor" />
    <path d="M12 7v8M8.5 11.8L12 15.3l3.5-3.5" fill="none" stroke="var(--glyph-hole, rgb(var(--bg-card)))" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A ring that fills as a file comes in, around a square that stops it. */
export const ProgressGlyph: React.FC<IconProps & { part: number; moving?: boolean }> = ({ className = 'w-6 h-6', part, moving = true }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.2" />
    <circle
      cx="12"
      cy="12"
      r="9.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      pathLength={100}
      strokeDasharray={`${Math.max(3, part * 100)} 100`}
      transform="rotate(-90 12 12)"
    />
    {moving ? <rect x="9" y="9" width="6" height="6" rx="1.3" fill="currentColor" /> : <path d="M12 8v6.5M9.2 12l2.8 2.8L14.8 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);

export const FileGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M7 3.5h6.5L18.5 8.5v12H5.5v-15a2 2 0 0 1 1.5-2zM13 3.5V9h5.5" />
  </Stroke>
);

export const BinGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7" />
  </Stroke>
);

export const HeartGlyph: React.FC<IconProps & { filled?: boolean }> = ({ className = 'w-6 h-6', filled = false }) => (
  <svg className={className} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 8.200 4.500c1.700 0 3 .9 3.800 2.200.8-1.300 2.100-2.200 3.800-2.200a4.700 4.700 0 0 1 4.700 4.700c0 6.200-8.500 11.100-8.500 11.100z" />
  </svg>
);

export const ShareGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M12 15V3.5M7.5 7.5L12 3l4.5 4.5M7.5 11H5v9.5h14V11h-2.5" />
  </Stroke>
);

export const ChevronRightGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M9 6l6 6-6 6" />
  </Stroke>
);

export const FlagGlyph: React.FC<IconProps> = ({ className }) => (
  <Stroke className={className}>
    <path d="M5 21V4M5 4.5c4-2.5 8 2.5 14 0v9.5c-6 2.5-10-2.5-14 0" />
  </Stroke>
);
