import React from 'react';

/** A speech bubble with a heart in it. */
export const TestimonyIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      d="M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2h-6l-5 3.5V18H5a2 2 0 01-2-2V6a2 2 0 012-2z"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      d="M12 14.5l-3.1-3a1.9 1.9 0 012.7-2.7l.4.4.4-.4a1.9 1.9 0 012.7 2.7l-3.1 3z"
    />
  </svg>
);
