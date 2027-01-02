import React, { useState, useEffect, useMemo, useRef } from 'react';
import HomePage from './HomePage';
import SettingsPage from './SettingsPage';
import EditProfilePage from './EditProfilePage';
import NotificationSettingsPage from './NotificationSettingsPage';
import { HomeIcon } from './icons/HomeIcon';
import { BibleIcon } from './icons/BibleIcon';
import { PlanIcon } from './icons/PlanIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import { NotificationIcon } from './icons/NotificationIcon';
import { AvatarIcon } from './icons/AvatarIcon';
import PlanPage from './PlanPage';
import PlanEditorPage from './PlanEditorPage';
import PlanDetailPage from './PlanDetailPage';
import CalendarPage from './CalendarPage';
import { Plan, PlanReadingSession } from '../types';
import { themeVariables } from '../data/readerThemes';
import { useIsDark } from '../hooks/useAppearance';
import { useReaderTheme } from '../hooks/useReader';
import {
  applyPlanDraft,
  completeDetails,
  getPlanReadings,
  getPlanToday,
  PlanDraft,
  readingsThroughDay,
  startOfDay,
  fromDayKey,
  toDayKey,
} from '../utils/planSchedule';
import BiblePage from './BiblePage';
import ReadingCompletedPage from './ReadingCompletedPage';
import { useUserProfile } from '../hooks/useUserProfile';
import { useAuth } from '../context/AuthContext';
import { fetchLiveCommunityPlans, followGroup, isOnFourChapters, undoFourChapters } from '../services/planService';
import BookmarksPage from './BookmarksPage';
import ReminderBanner from './ReminderBanner';
import ServiceReminderBanner from './ServiceReminderBanner';
import { getStoredNotificationSettings } from '../hooks/useNotificationSettings';
import {
  getStoredServiceReminderSettings,
  useServiceReminderPush,
  useServiceReminderBanner,
} from '../hooks/useServiceReminder';
import { SermonLibraryPage } from './SermonLibraryPage';
import { SermonDetailPage } from './SermonDetailPage';
import { sharedCode, takeWish } from '../services/guest';
import { downloadsReady, saveAsFile, startDownload } from '../services/downloads';
import { setFavourite } from '../services/favourites';
import {
  fetchUserPlans,
  mergeUserPlans,
  saveUserPlan,
} from '../services/userSyncService';
import { MessageTrackerPage } from './MessageTrackerPage';
import { AnnouncementsPage } from './AnnouncementsPage';
import { DiscipleshipPage } from './DiscipleshipPage';
import { GivingPage } from './GivingPage';
import { TestimonyPage } from './TestimonyPage';
import { StudentAccountPage } from './StudentAccountPage';
import { TestimonyIcon } from './icons/TestimonyIcon';
import { Sermon, fetchSermon } from '../services/sermonService';
import { MessageIcon } from './icons/MessageIcon';
import Player from './player/Player';
import { RevealHeader } from './RevealHeader';
import {
  useDailyReminder,
  isTodayScheduled,
  getScheduledDateToday,
  wasReminderFiredToday,
  markReminderFiredToday,
} from '../hooks/useDailyReminder';

type AppView =
  | 'home'
  | 'bible'
  | 'sermons'
  | 'sermonDetail'
  | 'messageTracker'
  | 'announcements'
  | 'discipleship'
  | 'giving'
  | 'testimony'
  | 'plan'
  | 'settings'
  | 'editProfile'
  | 'studentAccount'
  | 'notificationSettings'
  | 'createPlan'
  | 'planDetail'
  | 'calendar'
  | 'readingCompleted'
  | 'bookmarks';

interface BibleNavTarget {
    book: string;
    chapter: number;
    verse: number | null;
}

const USER_PLANS_KEY = 'userPlans';
const USER_PLANS_OWNER_KEY = 'userPlansOwnerId';

const getDailyCompletionKey = (planId: string) => {
  const today = new Date().toISOString().split('T')[0];
  return `dailyReadingCompleted-${planId}-${today}`;
};

const viewFromHash = (): AppView => {
  const hash = window.location.hash.replace('#/', '').replace('#', '').split('?')[0];
  switch (hash) {
    case 'bible': return 'bible';
    case 'sermons': return 'sermons';
    case 'sermons/detail':
    case 'sermon-detail': return 'sermonDetail';
    case 'message-tracker': return 'messageTracker';
    case 'announcements': return 'announcements';
    case 'discipleship': return 'discipleship';
    case 'giving': return 'giving';
    case 'testimony': return 'testimony';
    case 'plans':
    case 'plan': return 'plan';
    case 'settings': return 'settings';
    case 'profile':
    case 'editProfile': return 'editProfile';
    case 'student-account': return 'studentAccount';
    case 'notifications-settings': return 'notificationSettings';
    case 'create-plan': return 'createPlan';
    case 'plan-detail': return 'planDetail';
    case 'calendar': return 'calendar';
    case 'reading-completed': return 'readingCompleted';
    case 'bookmarks': return 'bookmarks';
    default: return 'home';
  }
};

const hashFromView = (view: AppView): string => {
  switch (view) {
    case 'home': return '#/';
    case 'bible': return '#/bible';
    case 'sermons': return '#/sermons';
    case 'sermonDetail': return '#/sermons/detail';
    case 'messageTracker': return '#/message-tracker';
    case 'announcements': return '#/announcements';
    case 'discipleship': return '#/discipleship';
    case 'giving': return '#/giving';
    case 'testimony': return '#/testimony';
    case 'plan': return '#/plans';
    case 'settings': return '#/settings';
    case 'editProfile': return '#/profile';
    case 'studentAccount': return '#/student-account';
    case 'notificationSettings': return '#/notifications-settings';
    case 'createPlan': return '#/create-plan';
    case 'planDetail': return '#/plan-detail';
    case 'calendar': return '#/calendar';
    case 'readingCompleted': return '#/reading-completed';
    case 'bookmarks': return '#/bookmarks';
    default: return '#/';
  }
};

/** The message in a message page's address, so a reload or the Back button brings up the same one: #/sermons/detail?id=145 */
const sermonAddress = (id: number): string => `${hashFromView('sermonDetail')}?id=${id}`;
const sermonIdFromHash = (): number | null =>
  Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('id')) || null;

interface SidebarItem {
  view: AppView;
  label: string;
  icon: React.ReactNode;
}

const DiscipleshipNavIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
  </svg>
);

const GivingNavIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

// Side menu shown on wide screens in place of the bottom tab bar.
const SIDEBAR_ITEMS: SidebarItem[] = [
  { view: 'home', label: 'Home', icon: <HomeIcon size={20} /> },
  { view: 'bible', label: 'Bible', icon: <BibleIcon size={20} /> },
  { view: 'sermons', label: 'Sermons', icon: <MessageIcon className="w-5 h-5" /> },
  { view: 'plan', label: 'Reading plans', icon: <PlanIcon size={20} /> },
  { view: 'announcements', label: 'Announcements', icon: <NotificationIcon size={20} /> },
  { view: 'discipleship', label: 'Discipleship', icon: <DiscipleshipNavIcon /> },
  { view: 'giving', label: 'Giving', icon: <GivingNavIcon /> },
  { view: 'testimony', label: 'Share a testimony', icon: <TestimonyIcon /> },
  { view: 'settings', label: 'Settings', icon: <SettingsIcon size={20} /> },
];

const MainApp: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(() => (sharedCode() ? 'sermonDetail' : viewFromHash()));
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [userPlans, setUserPlans] = useState<Plan[]>(() => {
    try {
      const savedPlans = window.localStorage.getItem(USER_PLANS_KEY);
      if (savedPlans) {
        const parsedPlans: Plan[] = JSON.parse(savedPlans);
        return parsedPlans.map(plan => ({
          ...plan,
          startDate: plan.startDate ? new Date(plan.startDate) : undefined,
        }));
      }
    } catch (error) {
      console.error("Error reading user plans from localStorage:", error);
    }
    return [];
  });
  // What the plan editor works on: nothing (a new plan), a plan to change, or one to start from.
  const [editorPlan, setEditorPlan] = useState<{ plan: Plan; isEditing: boolean } | null>(null);
  const [isCreatePlanDirty, setIsCreatePlanDirty] = useState(false);
  const [profile] = useUserProfile();
  const [bibleNavTarget, setBibleNavTarget] = useState<BibleNavTarget | null>(null);
  const [planReadingSession, setPlanReadingSession] = useState<PlanReadingSession | null>(null);
  const [offeredPlans, setOfferedPlans] = useState<Plan[]>([]);
  const [isDailyTaskCompleted, setIsDailyTaskCompleted] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState(getStoredNotificationSettings);
  const [serviceReminderSettings, setServiceReminderSettings] = useState(getStoredServiceReminderSettings);
  const { user } = useAuth();
  const readerTheme = useReaderTheme();
  const isAppDark = useIsDark();
  const visiblePlans = useMemo(() => userPlans.filter(plan => !plan.removed), [userPlans]);
  const userId = user?.userId ?? user?.id;
  const studentId = user?.student?.id;
  const plansLoadedRef = useRef(false);
  const userPlansRef = useRef(userPlans);
  userPlansRef.current = userPlans;

  // Sync browser Back/Forward navigation with active view
  useEffect(() => {
    const handleHashChange = () => {
      const newView = viewFromHash();
      setCurrentView(newView);
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  const activePlan = useMemo(() => {
    // The newest plan that has a reading today; otherwise the next to start, then the last to end.
    const started = userPlans
      .filter(plan => plan.startDate && !plan.removed)
      .map(plan => ({ plan, status: getPlanToday(plan)!.status, start: plan.startDate!.getTime() }))
      .reverse()
      .sort((a, b) => b.start - a.start);
    const upcoming = started.filter(({ status }) => status === 'upcoming');
    return (started.find(({ status }) => status === 'reading') ?? upcoming[upcoming.length - 1] ?? started[0])?.plan ?? null;
  }, [userPlans]);


  useEffect(() => {
    try {
        window.localStorage.setItem(USER_PLANS_KEY, JSON.stringify(userPlans));
    } catch (error) {
        console.error("Error saving user plans to localStorage:", error);
    }
  }, [userPlans]);

  // Pull the account's plans from the server and merge them with the plans on
  // this device, so plans made on the web and in the phone app stay in sync.
  // Linking a student account can bring in more plans, so it runs then too.
  useEffect(() => {
    if (!userId) {
      plansLoadedRef.current = false;
      return;
    }
    let cancelled = false;
    plansLoadedRef.current = false;

    const storedOwner = Number(window.localStorage.getItem(USER_PLANS_OWNER_KEY));
    let localPlans = userPlansRef.current;
    if (Number.isFinite(storedOwner) && storedOwner > 0 && storedOwner !== userId) {
      // Plans left on this device by a different account: start clean.
      localPlans = [];
      setUserPlans([]);
    }
    try {
      window.localStorage.setItem(USER_PLANS_OWNER_KEY, String(userId));
    } catch {
      // storage unavailable
    }

    (async () => {
      let remotePlans: Plan[] = [];
      try {
        remotePlans = await fetchUserPlans(userId);
      } catch {
        // Offline: keep the local plans for now.
      }
      if (cancelled) return;
      const { plans, toSave } = mergeUserPlans(localPlans, remotePlans);
      setUserPlans(plans);
      plansLoadedRef.current = true;
      for (const plan of toSave) {
        saveUserPlan(userId, plan).catch(() => {});
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, studentId]);

  useEffect(() => {
    if (!userPlansRef.current.some(plan => plan.groupStart && !plan.removed)) return;
    void fetchLiveCommunityPlans().then(offered => setUserPlans(previous => previous.map(plan => followGroup(plan, offered))));
  }, []);

  // Copies that got four chapters a day on 2 January 2027 go back, also those that arrive from the account later.
  const hasFourChapters = userPlans.some(isOnFourChapters);
  useEffect(() => {
    if (!hasFourChapters) return;
    void fetchLiveCommunityPlans().then(setOfferedPlans);
  }, [hasFourChapters]);

  useEffect(() => {
    const restored = userPlans.map(plan =>
      undoFourChapters(plan, offeredPlans, day => window.localStorage.getItem(`dailyReadingCompleted-${plan.id}-${day}`) === 'true')
    );
    if (restored.every((plan, i) => plan === userPlans[i])) return;
    setUserPlans(restored);
    setSelectedPlan(open => restored[userPlans.findIndex(plan => plan === open)] ?? open);
  }, [userPlans, offeredPlans]);

  // Push local changes (create, start, join, progress) to the account.
  useEffect(() => {
    if (!userId || !plansLoadedRef.current) return;
    for (const plan of userPlans) {
      saveUserPlan(userId, plan).catch(() => {});
    }
  }, [userPlans, userId]);

  useEffect(() => {
    if (!activePlan) {
      setIsDailyTaskCompleted(false);
      return;
    }
    setIsDailyTaskCompleted(
      window.localStorage.getItem(getDailyCompletionKey(activePlan.id)) === 'true'
    );
  }, [activePlan, currentView]);

  useEffect(() => {
    if (currentView !== 'bible' && currentView !== 'readingCompleted') {
      setPlanReadingSession(null);
    }
  }, [currentView]);

  // Re-read saved notification settings when navigating (e.g. back from the settings page).
  useEffect(() => {
    setNotificationSettings(getStoredNotificationSettings());
    setServiceReminderSettings(getStoredServiceReminderSettings());
  }, [currentView]);

  const { showBanner, dismissBanner } = useDailyReminder(notificationSettings, isDailyTaskCompleted);
  useServiceReminderPush(serviceReminderSettings.enabled, user?.userId ?? user?.id);
  const { slot: serviceSlot, dismiss: dismissServiceBanner } = useServiceReminderBanner(
    serviceReminderSettings.enabled
  );

  // Fire a system notification at the scheduled time while the app is open.
  useEffect(() => {
    if (!isTodayScheduled(notificationSettings)) return;
    if (isDailyTaskCompleted) return;
    if (wasReminderFiredToday()) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const delay = getScheduledDateToday(notificationSettings).getTime() - Date.now();
    if (delay < 0) return; // Time already passed today; the in-app banner covers it.

    const timer = window.setTimeout(() => {
      if (wasReminderFiredToday()) return;
      markReminderFiredToday();

      const title = 'Gethsemane - Daily Reading';
      const body = activePlan
        ? `Time for today's reading: ${activePlan.title}`
        : 'Time for your daily Bible reading.';
      try {
        new Notification(title, { body, tag: 'behold-daily-reminder' });
      } catch {
        // Some platforms (e.g. Android Chrome) only allow notifications via the service worker.
        navigator.serviceWorker?.ready
          .then((registration) => registration.showNotification(title, { body, tag: 'behold-daily-reminder' }))
          .catch(() => {});
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [notificationSettings, isDailyTaskCompleted, activePlan]);


  const handleNavigation = (targetView: AppView, force: boolean = false, targetHash: string = hashFromView(targetView)) => {
    if (!force && currentView === 'createPlan' && isCreatePlanDirty) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to discard them?")) {
        return; 
      }
    }
    if (currentView === 'createPlan' && targetView !== 'createPlan') {
      setIsCreatePlanDirty(false);
    }
    setCurrentView(targetView);

    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
      window.dispatchEvent(new Event('gethsemane:navigated'));
    }
  };


  /** Every change to a plan goes through here, so other devices can tell which copy is newest. */
  const updatePlan = (plan: Plan) => {
    const updated = { ...plan, updatedAt: Date.now() };
    setUserPlans(previous =>
      previous.some(p => p.id === plan.id)
        ? previous.map(p => (p.id === plan.id ? updated : p))
        : [...previous, updated]
    );
    setSelectedPlan(updated);
    return updated;
  };

  const isDoneToday = (planId: string) => window.localStorage.getItem(getDailyCompletionKey(planId)) === 'true';

  const openEditor = (editor: { plan: Plan; isEditing: boolean } | null) => {
    setEditorPlan(editor);
    handleNavigation('createPlan');
  };

  const handleSavePlan = (draft: PlanDraft) => {
    if (editorPlan?.isEditing) {
      updatePlan(applyPlanDraft(editorPlan.plan, draft, isDoneToday(editorPlan.plan.id)));
    } else {
      const newPlan: Plan = {
        id: `user-plan-${Date.now()}`,
        title: '',
        description: '',
        longDescription: '',
        type: 'user',
        category: editorPlan?.plan.category,
        details: draft.details,
      };
      updatePlan(applyPlanDraft(newPlan, draft, false));
    }
    handleNavigation('planDetail', true);
  };

  const handleLeavePlan = (plan: Plan) => {
    updatePlan({ ...plan, removed: true });
    setSelectedPlan(null);
    handleNavigation('plan', true);
  };

  const handleDeletePlan = () => {
    if (!editorPlan) return;
    updatePlan({ ...editorPlan.plan, removed: true });
    setSelectedPlan(null);
    handleNavigation('plan', true);
  };

  /** Starts a plan today from its first reading, also one that was read before. A group plan starts on the group's day. */
  const handleStartPlan = (plan: Plan) => {
    // A group that has finished can't be joined any more; its plan can be read again alone.
    const today = plan.groupStart && getPlanToday({ ...plan, startDate: fromDayKey(plan.groupStart) });
    const groupStart = today && today.status !== 'finished' ? plan.groupStart : undefined;
    const startDate = groupStart ? fromDayKey(groupStart) : startOfDay();
    window.localStorage.removeItem(getDailyCompletionKey(plan.id));
    updatePlan({
      ...plan,
      groupStart,
      startDate,
      readers: undefined,
      lastReadOn: undefined,
      progress: 0,
      readingsRead: 0,
      removed: undefined,
      details: completeDetails({ ...plan.details, readingsDone: undefined, daysDone: undefined }, startDate),
    });
  };

  const handleCompleteReading = (planId: string) => {
    const plan = userPlans.find(p => p.id === planId);
    const today = plan && getPlanToday(plan);
    if (!plan || !today?.day) return;

    const readingsRead = readingsThroughDay(plan.details, today.days, today.index);
    const total = getPlanReadings(plan.details).length;
    updatePlan({ ...plan, lastReadOn: toDayKey(), readingsRead, progress: Math.min(100, Math.round((readingsRead / total) * 100)) });
    window.localStorage.setItem(getDailyCompletionKey(planId), 'true');
    setIsDailyTaskCompleted(true);
    handleNavigation('readingCompleted', true);
  };
  
  const handleNavigateToVerse = (book: string, chapter: number, verse: number | null) => {
    setBibleNavTarget({ book, chapter, verse });
    handleNavigation('bible', true);
  };
  
  const startPlanReading = (plan: Plan) => {
    const day = getPlanToday(plan)?.day;
    if (!day) return;
    setSelectedPlan(plan);
    setPlanReadingSession({ planId: plan.id, passages: day.passages });
    handleNavigation('bible', true);
  };

  const handleContinueReading = () => {
    if (activePlan) startPlanReading(activePlan);
  };

  const handleDailyReadingComplete = () => {
    if (!planReadingSession) return;
    const { planId } = planReadingSession;
    setPlanReadingSession(null);
    handleCompleteReading(planId);
  };


  const [selectedSermon, setSelectedSermon] = useState<Sermon | null>(null);

  const selectedSermonRef = useRef(selectedSermon);
  selectedSermonRef.current = selectedSermon;

  const openSermon = (sermon: Sermon) => {
    setSelectedSermon(sermon);
    handleNavigation('sermonDetail', false, sermonAddress(sermon.id));
  };

  // After a reload, or Back and Forward between messages, show the message in the address.
  useEffect(() => {
    let active = true;
    const showFromAddress = () => {
      if (viewFromHash() !== 'sermonDetail') return;
      const id = sermonIdFromHash();
      if (id && selectedSermonRef.current?.id === id) return;
      const openLibrary = () => {
        window.history.replaceState(null, '', hashFromView('sermons'));
        setCurrentView('sermons');
      };
      if (!id) {
        openLibrary();
        return;
      }
      setSelectedSermon(null);
      void fetchSermon(id).then((sermon) => {
        // They may have gone somewhere else while it loaded.
        if (!active || viewFromHash() !== 'sermonDetail' || sermonIdFromHash() !== id) return;
        if (sermon) setSelectedSermon(sermon);
        else openLibrary();
      });
    };
    showFromAddress();
    window.addEventListener('popstate', showFromAddress);
    return () => {
      active = false;
      window.removeEventListener('popstate', showFromAddress);
    };
  }, []);

  /** From the player back to the page of the message that is open in it. */
  const handleOpenNotes = (sermon: Sermon) => {
    if (currentView !== 'sermonDetail' || selectedSermon?.id !== sermon.id) window.scrollTo(0, 0);
    openSermon(sermon);
  };

  // Opened from a share link: show that sermon, and do what a guest registered for.
  useEffect(() => {
    const code = sharedCode();
    if (!code) return;
    const wish = takeWish(code);
    document.title = 'Gethsemane';
    // They have seen what the welcome slides would tell them.
    localStorage.setItem('onboardingCompleted', 'true');
    const openLibrary = () => {
      window.history.replaceState(null, '', '/#/sermons');
      setCurrentView('sermons');
    };
    if (wish === 'more') {
      openLibrary();
      return;
    }
    window.history.replaceState(null, '', `/${sermonAddress(Number.parseInt(code, 10))}`);
    void fetchSermon(Number.parseInt(code, 10)).then(async (sermon) => {
      if (!sermon) {
        openLibrary();
        return;
      }
      setSelectedSermon(sermon);
      if (wish === 'favourite') setFavourite(sermon.id, true);
      if (wish === 'file') void saveAsFile(sermon);
      if (wish === 'download') {
        await downloadsReady;
        void startDownload(sermon);
      }
    });
  }, []);

  const renderContent = () => {
    switch (currentView) {
      case 'home':
        return <HomePage 
                  userProfile={{ ...profile, name: activeUserName }} 
                  activePlan={activePlan}
                  isDailyTaskCompleted={isDailyTaskCompleted}
                  onNavigateToPlan={() => handleNavigation('plan', true)}
                  onContinueReading={handleContinueReading}
                  onNavigateToAnnouncements={() => handleNavigation('announcements')}
                  onNavigateToDiscipleship={() => handleNavigation('discipleship')}
                  onNavigateToGiving={() => handleNavigation('giving')}
                  onNavigateToTestimony={() => handleNavigation('testimony')}
                  onNavigateToBible={() => handleNavigation('bible')}
                  onNavigateToSermons={() => handleNavigation('sermons')}
                />;
      case 'bible':
        return <BiblePage 
                    initialTarget={bibleNavTarget}
                    onNavigationHandled={() => setBibleNavTarget(null)}
                    planReadingSession={planReadingSession}
                    onDailyReadingComplete={handleDailyReadingComplete}
                    onLeavePlanReading={() => setPlanReadingSession(null)}
                />;
      case 'plan':
        return <PlanPage 
                  userPlans={visiblePlans}
                  onNavigateToCreatePlan={() => openEditor(null)} 
                  onNavigateToPlanDetail={(plan) => {
                    const currentUserPlan = visiblePlans.find(p => p.id === plan.id);
                    setSelectedPlan(currentUserPlan || plan);
                    handleNavigation('planDetail');
                  }}
                />;
      case 'settings':
        return <SettingsPage 
                  onNavigateToEditProfile={() => handleNavigation('editProfile')} 
                  onNavigateToStudentAccount={() => handleNavigation('studentAccount')}
                  onNavigateToNotificationSettings={() => handleNavigation('notificationSettings')}
                  onNavigateToCreatePlan={() => openEditor(null)}
                  onNavigateToBookmarks={() => handleNavigation('bookmarks')}
                  onNavigateBack={() => handleNavigation('home')}
                />;
      case 'editProfile':
        return <EditProfilePage onNavigateBack={() => handleNavigation('settings')} />;
      case 'studentAccount':
        return <StudentAccountPage onNavigateBack={() => handleNavigation('settings')} />;
      case 'notificationSettings':
        return <NotificationSettingsPage onNavigateBack={() => handleNavigation('settings')} />;
      case 'createPlan':
        return <PlanEditorPage
                  key={editorPlan?.plan.id ?? 'new'}
                  plan={editorPlan?.plan}
                  isEditing={editorPlan?.isEditing}
                  isDoneToday={!!editorPlan?.isEditing && isDoneToday(editorPlan.plan.id)}
                  onNavigateBack={() => handleNavigation(editorPlan ? 'planDetail' : 'plan')}
                  onSave={handleSavePlan}
                  onDelete={handleDeletePlan}
                  setIsDirty={setIsCreatePlanDirty}
                />;
      case 'planDetail':
        return selectedPlan && <PlanDetailPage 
                                  plan={selectedPlan}
                                  onNavigateBack={() => handleNavigation('plan')}
                                  onNavigateToCalendar={() => handleNavigation('calendar')} 
                                  onStartPlan={handleStartPlan}
                                  onJoinPlan={handleStartPlan}
                                  onLeavePlan={handleLeavePlan}
                                  isDoneToday={isDoneToday(selectedPlan.id)}
                                  onStartReading={() => startPlanReading(selectedPlan)}
                                  onEditPlan={(plan) => openEditor({ plan, isEditing: visiblePlans.some(p => p.id === plan.id) })}
                                />;
      case 'calendar':
        return selectedPlan && <CalendarPage 
                                  plan={selectedPlan}
                                  onNavigateBack={() => handleNavigation('planDetail')} 
                                />;
      case 'readingCompleted':
        return <ReadingCompletedPage 
                  planProgress={selectedPlan?.progress || 0}
                  onNavigateBack={() => handleNavigation('home')}
               />;
      case 'bookmarks':
        return <BookmarksPage
                  onNavigateBack={() => handleNavigation('settings')}
                  onNavigateToVerse={handleNavigateToVerse}
               />;
      case 'sermons':
        return <SermonLibraryPage 
                  onNavigateToTracker={() => handleNavigation('messageTracker')} 
                  onSelectSermon={(sermon) => {
                    openSermon(sermon);
                  }}
               />;
      case 'sermonDetail':
        if (!selectedSermon) return <p role="status" className="py-24 text-center text-sm text-brand-neutral">Loading the message</p>;
        return <SermonDetailPage 
                                    key={selectedSermon.id}
                                    sermon={selectedSermon} 
                                    onNavigateBack={() => handleNavigation('sermons')} 
                                  />;
      case 'messageTracker':
        return <MessageTrackerPage onNavigateBack={() => handleNavigation('sermons')} />;
      case 'announcements':
        return <AnnouncementsPage onNavigateBack={() => handleNavigation('home')} />;
      case 'discipleship':
        return <DiscipleshipPage onNavigateBack={() => handleNavigation('home')} />;
      case 'giving':
        return <GivingPage onNavigateBack={() => handleNavigation('home')} />;
      case 'testimony':
        return <TestimonyPage onNavigateBack={() => handleNavigation('home')} />;
      default:
        return <HomePage 
                  userProfile={profile} 
                  activePlan={activePlan}
                  isDailyTaskCompleted={isDailyTaskCompleted}
                  onNavigateToPlan={() => handleNavigation('plan', true)}
                  onContinueReading={handleContinueReading}
                  onNavigateToAnnouncements={() => handleNavigation('announcements')}
                  onNavigateToDiscipleship={() => handleNavigation('discipleship')}
                  onNavigateToGiving={() => handleNavigation('giving')}
                  onNavigateToTestimony={() => handleNavigation('testimony')}
                  onNavigateToBible={() => handleNavigation('bible')}
                  onNavigateToSermons={() => handleNavigation('sermons')}
                />;
    }
  };
  
  const NavButton: React.FC<{ tab: 'home' | 'bible' | 'sermons' | 'plan' | 'settings'; label: string; icon: React.ReactNode }> = ({ tab, label, icon }) => {
    const isSettingsSubView = ['editProfile', 'studentAccount', 'notificationSettings', 'bookmarks'].includes(currentView);
    const isPlanSubView = ['planDetail', 'createPlan', 'calendar', 'readingCompleted'].includes(currentView);
    const isSermonSubView = ['messageTracker', 'sermonDetail'].includes(currentView);
    const isActive = currentView === tab || (tab === 'settings' && isSettingsSubView) || (tab === 'plan' && isPlanSubView) || (tab === 'sermons' && isSermonSubView);
    
    // Design System Spec Section 4.4: active tab color-accent (or color-primary), inactive color-neutral
    const activeClasses = 'text-brand-accent bg-brand-nav-active-bg font-semibold';
    const inactiveClasses = 'text-brand-neutral/70 hover:text-brand-dark';

    return (
        <button 
            onClick={() => handleNavigation(tab)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 rounded-card-md px-2 py-1.5 transition-all duration-200 cursor-pointer ${isActive ? activeClasses : inactiveClasses}`}
        >
            {icon}
            <span className="text-[11px] font-medium leading-none">{label}</span>
        </button>
    );
  };

  const isViewActive = (view: AppView): boolean => {
    const subViews: Partial<Record<AppView, AppView[]>> = {
      settings: ['notificationSettings', 'bookmarks'],
      plan: ['planDetail', 'createPlan', 'calendar', 'readingCompleted'],
      sermons: ['messageTracker', 'sermonDetail'],
    };
    return currentView === view || (subViews[view] ?? []).includes(currentView);
  };

  const SideNavButton: React.FC<{ item: SidebarItem }> = ({ item }) => {
    const isActive = isViewActive(item.view);
    return (
      <button
        onClick={() => handleNavigation(item.view)}
        aria-current={isActive ? 'page' : undefined}
        className={`w-full flex items-center gap-3 rounded-card-md px-4 py-2.5 text-sm transition-colors cursor-pointer ${
          isActive
            ? 'bg-brand-nav-active-bg text-brand-primary font-semibold'
            : 'text-brand-neutral hover:bg-gray-100/80 hover:text-brand-dark font-medium'
        }`}
      >
        <span className="w-5 h-5 flex items-center justify-center shrink-0">{item.icon}</span>
        <span>{item.label}</span>
      </button>
    );
  };

  const isHeaderHidden = [
    'editProfile',
    'notificationSettings',
    'createPlan',
    'calendar',
    'planDetail',
    'settings',
    'bible',
    'sermons',
    'sermonDetail',
    'messageTracker',
    'announcements',
    'discipleship',
    'giving',
    'testimony',
    'readingCompleted',
    'bookmarks'
  ].includes(currentView);


  const activeUserName = user?.name || profile?.name || 'Disciple';

  // On wide screens (lg and up) the bottom tab bar becomes a side menu and the
  // page content gets a comfortable width. Phones keep the original layout.
  const desktopContentWidth =
    currentView === 'home'
      ? 'lg:max-w-[1600px]'
      : currentView === 'bible'
        ? 'lg:max-w-6xl'
        : currentView === 'readingCompleted'
          ? 'lg:max-w-3xl'
          : 'lg:max-w-[1400px]';

  // The reader's color scheme also covers the menus while the Bible is open.
  const isBible = currentView === 'bible';
  const chrome = isBible ? 'bible-chrome' : '';

  return (
    <div
      style={{ ...themeVariables(readerTheme), ...(!isBible && { colorScheme: isAppDark ? 'dark' : 'light' }) }}
      className={`${isBible ? 'bg-reader-bg' : 'bg-brand-bg'} min-h-screen max-w-md mx-auto flex flex-col lg:max-w-none lg:mx-0 lg:pl-64`}
    >
      <aside
        className={`app-menu ${chrome} hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 flex-col border-r border-gray-200/80 bg-white/80 backdrop-blur-sm`}
        aria-label="Main menu"
      >
        <button
          onClick={() => handleNavigation('home')}
          className="menu-logo mx-4 mt-4 h-24 overflow-hidden rounded-card-md flex items-center justify-center cursor-pointer hover:bg-brand-nav-active-bg/60 transition-colors"
          aria-label="Gethsemane home"
        >
          <img
            src="/images/logos/gkni-logo.png"
            alt="Gethsemane Kingdom Network Int'l"
            className="brand-logo w-44 h-44 max-w-none object-contain"
          />
        </button>

        <nav className="mt-4 flex-1 overflow-y-auto px-3 space-y-1">
          {SIDEBAR_ITEMS.map((item) => (
            <SideNavButton key={item.view} item={item} />
          ))}
        </nav>

        <button
          onClick={() => handleNavigation('editProfile')}
          className={`m-3 flex items-center gap-3 rounded-card-md border border-gray-200/80 bg-white p-3 text-left transition-colors cursor-pointer hover:bg-gray-50 ${currentView === 'editProfile' ? 'ring-2 ring-brand-primary/30' : ''}`}
          aria-label="Your profile"
        >
          <span className="w-10 h-10 shrink-0 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <AvatarIcon size={20} className="text-brand-dark" />
            )}
          </span>
          <span className="min-w-0">
            <span className="menu-name block truncate text-sm font-semibold text-brand-dark">{activeUserName}</span>
            <span className="menu-hint block truncate text-xs text-brand-neutral">View profile</span>
          </span>
        </button>
      </aside>

      <div className={`flex flex-col flex-grow w-full lg:mx-auto lg:px-10 2xl:px-14 ${desktopContentWidth}`}>
        {!isHeaderHidden && currentView === 'home' ? (
            <RevealHeader className="top-0 shrink-0">
              <header className="flex items-center justify-between px-6 pt-5 pb-2 shrink-0">
                <div className="flex items-center gap-2">
                  {/* Brand name removed from header as user is already in the app */}
                </div>
                <div className="flex items-center gap-3 ml-auto">
                  <button
                    onClick={() => handleNavigation('announcements')}
                    className="w-10 h-10 rounded-full bg-white border border-gray-200/80 shadow-xs flex items-center justify-center text-brand-dark hover:bg-gray-50 transition-colors cursor-pointer"
                    aria-label="Announcements & Notifications"
                    title="Notifications"
                  >
                    <NotificationIcon size={18} />
                  </button>
                  <button
                    onClick={() => handleNavigation('settings')}
                    className="w-10 h-10 rounded-full bg-white border border-gray-200/80 shadow-xs flex items-center justify-center text-brand-dark hover:bg-gray-50 transition-colors cursor-pointer lg:hidden"
                    aria-label="Settings"
                    title="Settings"
                  >
                    <SettingsIcon size={18} />
                  </button>
                  <button
                    onClick={() => handleNavigation('editProfile')}
                    className="w-10 h-10 rounded-full overflow-hidden border border-gray-200/80 shadow-xs flex items-center justify-center bg-gray-200 hover:opacity-90 transition-opacity cursor-pointer lg:hidden"
                    aria-label="Profile Avatar"
                    title="Profile"
                  >
                    {profile.avatarUrl ? (
                      <img src={profile.avatarUrl} alt={activeUserName} className="w-full h-full object-cover" />
                    ) : (
                      <AvatarIcon size={20} className="text-brand-dark" />
                    )}
                  </button>
                </div>
              </header>
            </RevealHeader>
          ) : null}

        {currentView === 'home' && serviceSlot && (
          <ServiceReminderBanner slot={serviceSlot} onDismiss={dismissServiceBanner} />
        )}

        {currentView === 'home' && showBanner && activePlan && (
          <ReminderBanner
            planTitle={activePlan.title}
            onReadNow={() => {
              dismissBanner();
              handleContinueReading();
            }}
            onDismiss={dismissBanner}
          />
        )}

        {renderContent()}
        <div className="h-[var(--player-space)] shrink-0" aria-hidden="true" />
      </div>

      <Player onOpenNotes={handleOpenNotes} />

      <footer className="fixed bottom-0 left-0 right-0 max-w-md mx-auto px-3 pb-3 z-30 lg:hidden">
          <div className={`app-menu ${chrome} flex justify-around items-center h-20 px-2 bg-brand-bg/95 backdrop-blur-sm border border-gray-200/80 shadow-md rounded-card-lg`}>
              <NavButton tab="home" label="Home" icon={<HomeIcon size={20} />} />
              <NavButton tab="bible" label="Bible" icon={<BibleIcon size={20} />} />
              <NavButton tab="sermons" label="Sermons" icon={<MessageIcon className="w-5 h-5" />} />
              <NavButton tab="plan" label="Plan" icon={<PlanIcon size={20} />} />
              <NavButton tab="settings" label="Settings" icon={<SettingsIcon size={20} />} />
          </div>
        </footer>
    </div>
  );
};

export default MainApp;