import React from 'react';
import { PRIVACY_URL, TERMS_URL } from '../services/legal';

/** Shown wherever someone can create an account. Google sign-in creates one too. */
export const AgreeNote: React.FC = () => (
  <p className="mt-6 text-center text-sm leading-relaxed text-brand-neutral">
    By continuing, you agree to the{' '}
    <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
      terms of use
    </a>{' '}
    and have read the{' '}
    <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
      privacy policy
    </a>
    .
  </p>
);
