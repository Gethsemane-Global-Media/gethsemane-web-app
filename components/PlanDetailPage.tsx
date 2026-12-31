import React, { useMemo, useState } from 'react';
import { Plan } from '../types';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { ArrowRightIcon } from './icons/ArrowRightIcon';
import { useCommunityPlan } from '../services/planService';
import { readingSpeed } from '../hooks/useReader';
import { RevealHeader } from './RevealHeader';
import {
  addDays,
  daysBetween,
  describeGroupDay,
  describePace,
  formatMinutes,
  formatPassages,
  fromDayKey,
  getPlanDays,
  getPlanToday,
  PlanDay,
  readingMinutes,
  toDayKey,
} from '../utils/planSchedule';

const CircularProgress: React.FC<{ percent: number }> = ({ percent }) => {
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <svg width="22" height="22" viewBox="0 0 22 22" className="shrink-0" aria-hidden="true">
      <circle cx="11" cy="11" r={radius} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
      <circle
        cx="11"
        cy="11"
        r={radius}
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 11 11)"
      />
    </svg>
  );
};

const PlanDetailHeader: React.FC<{ onNavigateBack: () => void }> = ({ onNavigateBack }) => (
  <RevealHeader className="top-0 shrink-0">
    <header className="shrink-0 px-6 pt-4 pb-2">
      <button
        onClick={onNavigateBack}
        className="text-brand-primary p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
        aria-label="Go back"
      >
        <ChevronLeftIcon size={28} />
      </button>
    </header>
  </RevealHeader>
);

interface PlanDetailPageProps {
  plan: Plan;
  onNavigateBack: () => void;
  onNavigateToCalendar: () => void;
  onStartPlan: (plan: Plan) => void;
  isDoneToday: boolean;
  onStartReading: () => void;
  onJoinPlan?: (plan: Plan) => void;
  onLeavePlan?: (plan: Plan) => void;
  /** Open the editor: to change a plan of one's own, or to set another pace before joining. */
  onEditPlan: (plan: Plan) => void;
}

const DayRow: React.FC<{ label: string; day: PlanDay; minutes: number; isHealing: boolean }> = ({ label, day, minutes, isHealing }) => (
  <li className="flex justify-between gap-4 py-3">
    <span className="min-w-0">
      <span className="block text-sm text-brand-secondary">{label}{isHealing && `, ${day.titles.join(', ')}`}</span>
      <span className="block font-medium text-brand-dark">{formatPassages(day.passages)}</span>
    </span>
    <span className="shrink-0 text-sm text-brand-secondary">{formatMinutes(minutes)}</span>
  </li>
);

/** Where the group is, and how many have done today's reading. */
const GroupCard: React.FC<{ plan: Plan; readers: Plan['readers'] }> = ({ plan, readers }) => {
  const hasStarted = daysBetween(fromDayKey(plan.groupStart!), new Date()) >= 0;
  // A count saved on the device yesterday says nothing about today.
  const readToday = hasStarted && readers?.countedOn === toDayKey() ? readers.readToday : null;
  return (
    <section className="mt-6 rounded-card-md bg-brand-nav-active-bg p-5" aria-label="The group">
      <p className="font-semibold text-brand-dark">{describeGroupDay(plan)}</p>
      {readers && (
        <p className="mt-1 text-sm text-brand-neutral">
          {readToday === null
            ? `${readers.joined.toLocaleString('en-GB')} joined`
            : `${readToday.toLocaleString('en-GB')} of ${readers.joined.toLocaleString('en-GB')} have finished today's reading`}
        </p>
      )}
      {readers && readToday !== null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-300" aria-hidden="true">
          <div className="h-full rounded-full bg-brand-primary" style={{ width: `${(readToday / readers.joined) * 100}%` }} />
        </div>
      )}
    </section>
  );
};

const PlanDetailPage: React.FC<PlanDetailPageProps> = ({ plan, isDoneToday, onNavigateBack, onNavigateToCalendar, onStartPlan, onStartReading, onJoinPlan, onLeavePlan, onEditPlan }) => {
  const savedSpeed = readingSpeed.use().wordsPerMinute;
  const speed = plan.details.wordsPerMinute || savedSpeed;
  const today = useMemo(() => getPlanToday(plan), [plan]);
  const days = useMemo(() => today?.days ?? getPlanDays(plan.details), [plan, today]);
  const isHealing = plan.details.order === 'healing';

  const formatDate = (date: Date) =>
    date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const isCommunity = plan.type === 'community';
  const offered = useCommunityPlan(plan.id);
  const [isConfirmingLeave, setIsConfirmingLeave] = useState(false);

  if (!today) {
    // Someone who joins a group late begins with the reading the group is on.
    const firstDay = plan.groupStart ? Math.max(0, daysBetween(fromDayKey(plan.groupStart), new Date())) : 0;
    return (
      <>
        <PlanDetailHeader onNavigateBack={onNavigateBack} />

        <main className="flex-grow flex flex-col px-6 pb-28 lg:pb-12 lg:max-w-4xl lg:w-full lg:mx-auto">
          {isCommunity && (
            <div className="inline-flex items-center gap-1.5 self-start bg-brand-neutral/10 text-brand-neutral text-xs font-semibold px-3 py-1 rounded-full mb-4">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              {plan.groupStart ? 'Group plan' : 'Community plan'}
            </div>
          )}

          <h1 className="text-3xl font-bold text-brand-dark leading-tight">{plan.title}</h1>

          {!plan.groupStart && offered?.readers && (
            <p className="text-brand-secondary mt-2 text-sm">
              <span className="font-semibold text-brand-dark">{offered.readers.joined.toLocaleString('en-GB')}</span>{' '}
              {offered.readers.joined === 1 ? 'person is' : 'people are'} reading this plan
            </p>
          )}

          <p className="text-brand-secondary mt-4 text-[15px] leading-relaxed">
            {plan.longDescription}
          </p>

          {plan.groupStart && <GroupCard plan={plan} readers={offered?.readers} />}

          <div className="mt-10 space-y-5">
            <div className="flex justify-between items-center">
              <span className="text-brand-secondary">Duration</span>
              <span className="text-brand-dark font-medium">{plan.details.duration}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-brand-secondary">Pace</span>
              <span className="text-brand-dark font-medium">{describePace(plan.details)}</span>
            </div>
            <button
              onClick={onNavigateToCalendar}
              className="flex justify-between items-center w-full text-brand-green font-medium pt-1"
            >
              <span>View calendar</span>
              <ChevronRightIcon className="text-brand-green" />
            </button>
          </div>

          <section className="mt-8">
            <h2 className="text-base font-medium text-brand-accent">{firstDay > 0 ? 'What the group reads now' : 'First days'}</h2>
            <ol className="mt-1 divide-y divide-gray-200">
              {days.slice(firstDay, firstDay + 3).map((day, i) => (
                <DayRow key={i} label={`Day ${firstDay + i + 1}`} day={day} minutes={readingMinutes(day.words, speed)} isHealing={isHealing} />
              ))}
            </ol>
          </section>

          <div className="flex-grow min-h-[2rem]" />

          <button
            onClick={() => isCommunity && onJoinPlan ? onJoinPlan(plan) : onStartPlan(plan)}
            className="w-full py-5 bg-brand-dark text-white rounded-full font-semibold text-lg hover:bg-opacity-90 transition-colors mb-4"
          >
            {plan.groupStart ? 'Join the group' : isCommunity ? 'Join Plan' : 'Start Plan'}
          </button>
          {!plan.groupStart && (
            <button
              onClick={() => onEditPlan(plan)}
              className="w-full py-3 text-base font-semibold text-brand-primary underline cursor-pointer"
            >
              {isCommunity ? 'Set my own time and pace' : 'Edit plan'}
            </button>
          )}
        </main>
      </>
    );
  }

  // Active Plan View
  const { status, day: todaysDay, index } = today;
  const progress = plan.progress || 0;
  const comingUp = days.slice(Math.max(0, index + 1), Math.max(0, index + 1) + 3);

  return (
    <>
      <PlanDetailHeader onNavigateBack={onNavigateBack} />

      <main className="flex-grow flex flex-col px-6 pb-28 lg:pb-12 lg:max-w-4xl lg:w-full lg:mx-auto">
        <h1 className="text-3xl font-bold text-brand-dark leading-tight">{plan.title}</h1>
        <p className="text-brand-secondary mt-4 text-[15px] leading-relaxed">
          {plan.longDescription}
        </p>

        {plan.groupStart && <GroupCard plan={plan} readers={offered?.readers} />}
        {!plan.groupStart && offered?.groupStart && onJoinPlan && (
          <div className="mt-6 rounded-card-md border border-gray-200 bg-white p-5">
            <p className="font-semibold text-brand-dark">This is now a group plan</p>
            <p className="mt-1 text-sm text-brand-secondary">
              {describeGroupDay(offered)}. If you join, you read on the group&apos;s day and your own progress starts over.
            </p>
            <button onClick={() => onJoinPlan(offered)} className="mt-4 min-h-[44px] rounded-full bg-brand-dark px-5 text-sm font-semibold text-white cursor-pointer">
              Join the group
            </button>
          </div>
        )}

        <div className="mt-10 space-y-5">
          <div className="flex justify-between items-center">
            <span className="text-brand-secondary">Pace</span>
            <span className="text-brand-dark font-medium">{describePace(plan.details)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-brand-secondary">Ends</span>
            <span className="text-brand-dark font-medium">{formatDate(today.endDate)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-brand-secondary">Percentage completed</span>
            <span className="text-brand-dark font-medium">{progress}%</span>
          </div>
          <button
            onClick={onNavigateToCalendar}
            className="flex justify-between items-center w-full text-brand-green font-medium pt-1"
          >
            <span>View calendar</span>
            <ChevronRightIcon className="text-brand-green" />
          </button>
          {status !== 'finished' && !plan.groupStart && (
            <button
              onClick={() => onEditPlan(plan)}
              className="flex justify-between items-center w-full text-brand-green font-medium pt-1 cursor-pointer"
            >
              <span>Edit plan</span>
              <ChevronRightIcon className="text-brand-green" />
            </button>
          )}
        </div>

        <section className="mt-10">
          <h2 className="text-base font-medium text-brand-accent">Today&apos;s task</h2>
          <div className="mt-3 bg-brand-primary p-5 rounded-card-lg text-white min-h-[200px] flex flex-col">
            {todaysDay ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="bg-brand-accent text-white text-xs font-semibold px-3 py-1 rounded-pill">Day {today.dayNumber}</span>
                  <span className="text-sm text-white/80">{formatMinutes(readingMinutes(todaysDay.words, speed))}</span>
                </div>
                <p className="text-2xl font-bold mt-4 leading-snug">{formatPassages(todaysDay.passages)}</p>
                {todaysDay.titles.length > 0 && <p className="mt-2 text-sm text-white/80">{todaysDay.titles.join(', ')}</p>}

                <div className="flex justify-between items-end mt-auto pt-8">
                  <div className="flex items-center gap-2">
                    <CircularProgress percent={progress} />
                    <span className="text-sm font-medium">{isDoneToday ? 'Done for today' : `${progress}%`}</span>
                  </div>
                  <button
                    onClick={onStartReading}
                    className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center text-white shrink-0 hover:bg-brand-white/10 transition-colors cursor-pointer"
                    aria-label={isDoneToday ? "Read today's reading again" : "Start today's reading"}
                  >
                    <ArrowRightIcon size={22} />
                  </button>
                </div>
              </>
            ) : status === 'upcoming' ? (
              <div className="flex flex-col justify-center flex-grow">
                <p className="text-2xl font-bold">Next reading: {formatDate(today.startDate)}</p>
                {days[0] && <p className="mt-2 text-white/80">{formatPassages(days[0].passages)}</p>}
              </div>
            ) : (
              <div className="flex flex-col items-start justify-center flex-grow">
                <p className="text-2xl font-bold">{progress >= 100 ? 'Plan completed!' : 'This plan has ended'}</p>
                <button onClick={() => onStartPlan(plan)} className="mt-4 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand-primary cursor-pointer">
                  Start again
                </button>
              </div>
            )}
          </div>
        </section>

        {comingUp.length > 0 && (
          <section className="mt-8">
            <h2 className="text-base font-medium text-brand-accent">Coming up</h2>
            <ol className="mt-1 divide-y divide-gray-200">
              {comingUp.map((day, i) => {
                const place = Math.max(0, index + 1) + i;
                return (
                  <DayRow
                    key={place}
                    label={formatDate(addDays(today.startDate, place))}
                    day={day}
                    minutes={readingMinutes(day.words, speed)}
                    isHealing={isHealing}
                  />
                );
              })}
            </ol>
          </section>
        )}

        {plan.groupStart && onLeavePlan && (
          <div className="mt-10">
            {isConfirmingLeave ? (
              <div className="rounded-2xl border border-gray-200 p-4">
                <p className="text-sm text-brand-dark">Leave the group and delete your progress?</p>
                <div className="mt-3 flex gap-3">
                  <button onClick={() => setIsConfirmingLeave(false)} className="flex-1 rounded-full border border-gray-200 py-2.5 text-sm font-semibold text-brand-dark cursor-pointer">
                    Stay
                  </button>
                  <button onClick={() => onLeavePlan(plan)} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white cursor-pointer">
                    Leave group
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setIsConfirmingLeave(true)} className="py-3 text-sm font-semibold text-red-600 cursor-pointer">
                Leave group
              </button>
            )}
          </div>
        )}
      </main>
    </>
  );
};

export default PlanDetailPage;
