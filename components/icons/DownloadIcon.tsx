import React from 'react';

interface DownloadIconProps {
  size?: number;
  className?: string;
  'aria-label'?: string;
}

export const DownloadIcon: React.FC<DownloadIconProps> = ({
  size = 24,
  className = '',
  'aria-label': ariaLabel = 'Download',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label={ariaLabel}
  >
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
);
