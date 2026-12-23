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

export const NextGlyph: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M5 5.6v12.8c0 .8.9 1.3 1.6.8l9.4-6.4c.6-.4.6-1.2 0-1.6L6.600 4.800C5.900 4.300 5 4.800 5 5.600z" />
    <rect x="17" y="4.500" width="2.600" height="15" rx="1.100" />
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
      strokeWidth="2.200"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={back ? 'translate(32 0) scale(-1 1)' : undefined}
    >
      <path d="M16 5.500a11.500 11.500 0 1 0 11.500 11.500" />
      <path d="M15 1.800l4.200 3.700L15 9.200" />
    </g>
    <text x="16" y="20.800" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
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
    <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />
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
    <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500H4z" />
    {muted ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />}
  </Stroke>
);

export const ExpandGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
  </Stroke>
);

export const CheckGlyph: React.FC<IconProps> = (props) => (
  <Stroke {...props}>
    <path d="M5 12.500l4.500 4.500L19 7.500" />
  </Stroke>
);

export const Spinner: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <span
    className={`${className} inline-block rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin`}
    aria-hidden="true"
  />
);
