import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { keepDraft, loadDraft, sendTestimony, TESTIMONY_CATEGORIES, TestimonyDraft } from '../services/testimonies';
import { toDayKey } from '../utils/planSchedule';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';
import { TestimonyIcon } from './icons/TestimonyIcon';
import { RevealHeader } from './RevealHeader';

interface Props {
  onNavigateBack: () => void;
}

const field =
  'w-full mt-1.5 min-h-[52px] rounded-2xl border border-gray-300 bg-white px-4 py-3 text-base text-brand-dark focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30';
const button =
  'min-h-[52px] w-full rounded-full px-6 text-base font-semibold cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';

const Field: React.FC<{ id: string; label: string; optional?: boolean; children: React.ReactNode }> = ({ id, label, optional, children }) => (
  <div className="min-w-0">
    <label htmlFor={id} className="text-[15px] font-semibold text-brand-dark">
      {label} {optional && <span className="font-normal text-brand-neutral">(optional)</span>}
    </label>
    {children}
  </div>
);

/** Where a member writes what God did for them. It goes to the ministry team in Rooted. */
export const TestimonyPage: React.FC<Props> = ({ onNavigateBack }) => {
  const { user } = useAuth();
  const userId = user?.userId ?? user?.id ?? 0;
  const blank = () => loadDraft(userId, { name: user?.name ?? '', email: user?.email });
  const [draft, setDraft] = useState<TestimonyDraft>(blank);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sent]);

  const change = (changes: Partial<TestimonyDraft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    keepDraft(userId, next);
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setError(null);
    setSending(true);
    try {
      await sendTestimony(draft);
      keepDraft(userId, null);
      setSent(true);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setSending(false);
    }
  };

  const writeAnother = () => {
    setDraft(blank());
    setSent(false);
  };

  return (
    <div className="flex-grow flex flex-col px-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <RevealHeader className="top-0 shrink-0" backdrop="-inset-x-6 inset-y-0 bg-brand-bg">
        <header className="flex h-16 items-center">
          <button
            onClick={onNavigateBack}
            className="text-brand-primary p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeftIcon />
          </button>
        </header>
      </RevealHeader>

      <main className="flex-grow pb-36 lg:pb-12">
        {sent ? (
          <div role="status" className="flex flex-col items-center pt-12 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-nav-active-bg text-brand-primary">
              <TestimonyIcon className="w-10 h-10" />
            </span>
            <h1 className="mt-6 text-3xl font-bold text-brand-dark">Thank you for sharing</h1>
            <p className="mt-3 max-w-sm text-base leading-relaxed text-brand-neutral">
              Your testimony is with the ministry team. We rejoice with you in what God has done.
            </p>
            <div className="mt-8 w-full max-w-sm space-y-2">
              <button onClick={onNavigateBack} className={`${button} bg-brand-primary text-white`}>
                Back to home
              </button>
              <button onClick={writeAnother} className={`${button} text-brand-primary hover:bg-gray-100`}>
                Share another testimony
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-brand-dark">Share your testimony</h1>
            <p className="mt-2 text-base leading-relaxed text-brand-neutral">
              Tell us what God has done for you. It goes to the ministry team.
            </p>

            <form onSubmit={onSubmit} className="mt-8 space-y-6">
              <Field id="testimony-title" label="Title">
                <input
                  id="testimony-title"
                  required
                  maxLength={255}
                  placeholder="For example: God healed my mother"
                  value={draft.title}
                  onChange={(event) => change({ title: event.target.value })}
                  className={field}
                />
              </Field>
              <Field id="testimony-story" label="Your testimony">
                <textarea
                  id="testimony-story"
                  required
                  rows={8}
                  maxLength={20000}
                  value={draft.story}
                  onChange={(event) => change({ story: event.target.value })}
                  className={`${field} leading-relaxed`}
                />
              </Field>
              <div className="grid gap-6 lg:grid-cols-2">
                <Field id="testimony-category" label="What is it about?">
                  <select
                    id="testimony-category"
                    required
                    value={draft.category}
                    onChange={(event) => change({ category: event.target.value })}
                    className={field}
                  >
                    <option value="">Choose one</option>
                    {TESTIMONY_CATEGORIES.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </Field>
                <Field id="testimony-date" label="When did it happen?" optional>
                  <input
                    id="testimony-date"
                    type="date"
                    max={toDayKey()}
                    value={draft.happened_on}
                    onChange={(event) => change({ happened_on: event.target.value })}
                    className={`${field} appearance-none`}
                  />
                </Field>
              </div>
              <Field id="testimony-occasion" label="Service, programme or place" optional>
                <input
                  id="testimony-occasion"
                  maxLength={255}
                  value={draft.occasion}
                  onChange={(event) => change({ occasion: event.target.value })}
                  className={field}
                />
              </Field>
              <div className="grid gap-6 lg:grid-cols-2">
                <Field id="testimony-name" label="Your name">
                  <input
                    id="testimony-name"
                    required
                    maxLength={255}
                    autoComplete="name"
                    value={draft.person_name}
                    onChange={(event) => change({ person_name: event.target.value })}
                    className={field}
                  />
                </Field>
                <Field id="testimony-contact" label="Phone or email" optional>
                  <input
                    id="testimony-contact"
                    maxLength={255}
                    value={draft.contact}
                    onChange={(event) => change({ contact: event.target.value })}
                    className={field}
                  />
                </Field>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4">
                <input
                  type="checkbox"
                  checked={draft.may_share}
                  onChange={(event) => change({ may_share: event.target.checked })}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#3F7800]"
                />
                <span>
                  <span className="block text-[15px] font-semibold text-brand-dark">The ministry may share this publicly</span>
                  <span className="mt-0.5 block text-sm text-brand-neutral">Leave it empty to keep it between you and the ministry team.</span>
                </span>
              </label>

              {error && (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[15px] text-red-800">
                  {error}
                </p>
              )}

              <button type="submit" disabled={sending} className={`${button} bg-brand-primary text-white disabled:cursor-wait disabled:opacity-60`}>
                {sending ? 'Sending' : 'Send testimony'}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
};
