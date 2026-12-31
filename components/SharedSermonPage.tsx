import React, { useEffect, useState } from 'react';
import { keepWish, needsAccount, setGuest, stopAsking, useAsking, type Wish } from '../services/guest';
import type { Sermon } from '../services/sermonService';
import { fetchShared, rememberCode } from '../services/shareSermon';
import { AuthView } from '../types';
import { Notice } from './Notice';
import Player from './player/Player';
import { Spinner } from './player/icons';
import { SermonDetailPage } from './SermonDetailPage';

const ASKS: Record<Wish, { title: string; text: string }> = {
  download: { title: 'Register to download this sermon', text: 'Create a free account to continue. We’ll bring you straight back here and start the download.' },
  file: { title: 'Register to save this sermon', text: 'Create a free account to continue. We’ll bring you straight back here and save the file.' },
  favourite: { title: 'Register to keep your favourites', text: 'Create a free account to continue. We’ll bring you straight back here, with this sermon in your favourites.' },
  report: { title: 'Register to report a wrong word', text: 'Create a free account to continue. We’ll bring you straight back to this sermon, where you left it.' },
  more: { title: 'Register to hear more sermons', text: 'This link opens one sermon. Create a free account to continue to all the others.' },
};

/** The sermon from a share link, for someone who isn't signed in. */
export const SharedSermonPage: React.FC<{ code: string; onSignIn: (view: AuthView) => void }> = ({ code, onSignIn }) => {
  const [sermon, setSermon] = useState<Sermon | null>(null);
  const [problem, setProblem] = useState<'gone' | 'unreachable' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const asking = useAsking();

  useEffect(() => {
    let current = true;
    setProblem(null);
    fetchShared(code)
      .then((found) => {
        if (!current) return;
        if (!found) {
          setProblem('gone');
          return;
        }
        rememberCode(found.id, code);
        setGuest(found.id);
        setSermon(found);
        document.title = `${found.title} | Gethsemane`;
      })
      .catch(() => current && setProblem('unreachable'));
    return () => {
      current = false;
      setGuest(null);
      document.title = 'Gethsemane';
    };
  }, [code, attempt]);

  const goSignIn = (view: AuthView, wish: Wish | null) => {
    keepWish(code, wish);
    stopAsking();
    onSignIn(view);
  };

  if (!sermon) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 bg-brand-bg px-6 text-center text-brand-dark">
        <img src="/images/logos/gkni-logo.png" alt="Gethsemane Kingdom Network Int'l" className="brand-logo -my-8 h-44 w-44 object-contain" />
        {!problem ? (
          <p role="status" className="flex items-center gap-3 text-brand-neutral">
            <Spinner className="h-5 w-5" /> Opening the sermon…
          </p>
        ) : (
          <>
            <h1 className="text-xl font-semibold">{problem === 'gone' ? 'This link doesn’t open a sermon' : 'The sermon couldn’t be opened'}</h1>
            <p className="text-[15px] text-brand-neutral">
              {problem === 'gone' ? 'Part of the link may be missing, or the sermon is no longer available. Ask for the link again.' : 'Check your connection, then try again.'}
            </p>
            {problem === 'unreachable' && (
              <button type="button" onClick={() => setAttempt(attempt + 1)} className="min-h-[48px] rounded-full bg-brand-primary px-8 font-semibold text-white cursor-pointer">
                Try again
              </button>
            )}
            <a href="/" className="flex min-h-[48px] items-center rounded-full px-6 font-semibold text-brand-primary">
              Open the Gethsemane app
            </a>
          </>
        )}
      </main>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-brand-bg lg:max-w-[1400px] lg:px-10">
      <SermonDetailPage sermon={sermon} onNavigateBack={() => needsAccount('more')}>
        <section className="rounded-2xl border border-gray-200/90 bg-white p-5 text-brand-dark">
          <h2 className="text-base font-semibold">Hear more from Gethsemane</h2>
          <p className="mt-1 text-sm leading-relaxed text-brand-neutral">
            Register for free to play every sermon, keep your favourites and download them to hear offline.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => goSignIn(AuthView.SIGN_UP, null)} className="min-h-[48px] rounded-full bg-brand-primary px-6 text-sm font-semibold text-white cursor-pointer">
              Register
            </button>
            <button type="button" onClick={() => goSignIn(AuthView.SIGN_IN, null)} className="min-h-[48px] rounded-full px-5 text-sm font-semibold text-brand-primary hover:bg-brand-nav-active-bg cursor-pointer">
              Sign in
            </button>
          </div>
        </section>
      </SermonDetailPage>
      <Player />
      {asking && (
        <Notice
          title={ASKS[asking].title}
          onClose={stopAsking}
          actions={[
            { label: 'Register', onPress: () => goSignIn(AuthView.SIGN_UP, asking) },
            { label: 'I have an account', onPress: () => goSignIn(AuthView.SIGN_IN, asking) },
          ]}
        >
          {ASKS[asking].text}
        </Notice>
      )}
    </div>
  );
};
