import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';
import { StudentIcon } from './icons/StudentIcon';
import { RevealHeader } from './RevealHeader';

interface Props {
  onNavigateBack: () => void;
}

const field =
  'w-full mt-1.5 min-h-[52px] rounded-2xl border border-gray-300 bg-white px-4 py-3 text-base text-brand-dark focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30';

/** Where a student or alumnus connects this account to their record in the Gethsemane schools. */
export const StudentAccountPage: React.FC<Props> = ({ onNavigateBack }) => {
  const { user, linkStudent } = useAuth();
  const [matric, setMatric] = useState('');
  const [password, setPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const student = user?.student;
  const schools = [...new Set((student?.waves ?? []).map((wave) => [wave.school?.name, wave.name].filter(Boolean).join(', ')))];

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setError(null);
    setSending(true);
    try {
      await linkStudent(matric.trim(), password);
      setPassword('');
      window.scrollTo(0, 0);
    } catch (problem) {
      setError(
        problem instanceof TypeError
          ? 'Your account could not be linked. Check your connection and try again.'
          : (problem as Error).message
      );
    } finally {
      setSending(false);
    }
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
        {student ? (
          <div role="status">
            <h1 className="text-3xl font-bold text-brand-dark">Your student account is linked</h1>
            <div className="mt-6 flex items-start gap-4 rounded-3xl border border-gray-200 bg-white p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-nav-active-bg text-brand-primary">
                <StudentIcon />
              </span>
              <div className="min-w-0 break-words">
                <p className="text-lg font-semibold text-brand-dark">
                  {student.first_name} {student.last_name}
                </p>
                {student.matric_number && <p className="mt-0.5 text-[15px] text-brand-neutral">{student.matric_number}</p>}
                {schools.map((school) => (
                  <p key={school} className="mt-0.5 text-[15px] text-brand-neutral">{school}</p>
                ))}
              </div>
            </div>
            <p className="mt-4 text-base leading-relaxed text-brand-neutral">
              This is your name in the school records and on your certificates. The name you show in the app can be different, and you can change it in Edit profile.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-brand-dark">Link your student account</h1>
            <p className="mt-2 text-base leading-relaxed text-brand-neutral">
              For students and alumni of the Gethsemane schools. You keep signing in with {user?.email ?? 'your own email'}.
            </p>

            <form onSubmit={onSubmit} className="mt-8 space-y-6">
              <div>
                <label htmlFor="student-matric" className="text-[15px] font-semibold text-brand-dark">Matric number or student email</label>
                <input
                  id="student-matric"
                  required
                  maxLength={255}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="off"
                  value={matric}
                  onChange={(event) => setMatric(event.target.value)}
                  className={field}
                />
              </div>
              <div>
                <label htmlFor="student-password" className="text-[15px] font-semibold text-brand-dark">Student portal password</label>
                <input
                  id="student-password"
                  type="password"
                  required
                  autoComplete="off"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={field}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[15px] text-red-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="min-h-[52px] w-full rounded-full bg-brand-primary px-6 text-base font-semibold text-white cursor-pointer disabled:cursor-wait disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
              >
                {sending ? 'Linking' : 'Link account'}
              </button>
            </form>

            <p className="mt-6 text-[15px] leading-relaxed text-brand-neutral">
              No portal password, or you forgot it? Ask the school office to link your account, and tell them the email you use here.
            </p>
          </>
        )}
      </main>
    </div>
  );
};
