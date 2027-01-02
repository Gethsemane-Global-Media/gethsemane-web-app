import React, { useState } from 'react';
import { PlusCircleIcon } from './icons/PlusCircleIcon';
import { BookmarkIcon } from './icons/BookmarkIcon';
import { PlayCircleIcon } from './icons/PlayCircleIcon';
import { NotificationIcon } from './icons/NotificationIcon';
import { StudentIcon } from './icons/StudentIcon';
import { ShareIcon } from './icons/ShareIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { APP_DOWNLOAD_URL } from '../services/appDownload';
import { DELETE_ACCOUNT_URL, PRIVACY_URL, TERMS_URL } from '../services/legal';
import { TelegramIcon, YouTubeIcon, FacebookIcon, InstagramIcon } from './icons/SocialIcons';
import { WhatsAppIcon } from './icons/WhatsAppIcon';
import { useUserProfile } from '../hooks/useUserProfile';
import { Appearance, appearance, setAppearance } from '../hooks/useAppearance';
import { useAuth } from '../context/AuthContext';
import ShareModal from './ShareModal';

const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'device', label: 'Same as device' },
];

const LEGAL_LINKS = [
  { label: 'Privacy policy', href: PRIVACY_URL },
  { label: 'Terms of use', href: TERMS_URL },
  { label: 'Delete my account', href: DELETE_ACCOUNT_URL },
];

interface SettingsPageProps {
  onNavigateToEditProfile: () => void;
  onNavigateToStudentAccount: () => void;
  onNavigateToNotificationSettings: () => void;
  onNavigateToCreatePlan: () => void;
  onNavigateToBookmarks: () => void;
  onNavigateBack: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({
  onNavigateToEditProfile,
  onNavigateToStudentAccount,
  onNavigateToNotificationSettings,
  onNavigateToCreatePlan,
  onNavigateToBookmarks,
}) => {
  const [profile] = useUserProfile();
  const { user, logout } = useAuth();
  const chosenAppearance = appearance.use();
  const [showShareModal, setShowShareModal] = useState(false);

  // Authenticated user state takes precedence
  const displayName = user?.name || profile.name || 'Disciple';
  const displayRole = user?.role || profile.role || 'Community Member';
  const displayAvatar = user?.avatarUrl || profile.avatarUrl;

  const settingsItems = [
    { icon: <StudentIcon />, label: user?.student ? 'Student account' : 'Link your student account', onClick: onNavigateToStudentAccount },
    { icon: <PlusCircleIcon />, label: 'Create Bible plans', onClick: onNavigateToCreatePlan },
    { icon: <BookmarkIcon aria-label="" />, label: 'Saved verses, highlights and notes', onClick: onNavigateToBookmarks },
    { icon: <PlayCircleIcon />, label: 'Audio Scripture', onClick: () => {} },
    { icon: <NotificationIcon />, label: 'Reminder settings', onClick: onNavigateToNotificationSettings },
  ];

  // The share card carries the QR code and the actions, so it always opens
  // instead of handing the invite straight to the OS share sheet.
  const handleShare = () => setShowShareModal(true);

  return (
    <div className="flex-grow flex flex-col min-h-screen overflow-y-auto pb-36 lg:pb-12">
      <main className="flex-grow px-6 pt-6 flex flex-col lg:px-0 lg:grid lg:grid-cols-2 lg:gap-x-12 lg:items-start lg:content-start">
        <h1 className="text-4xl font-bold text-brand-dark lg:col-span-2">Settings</h1>

        <div className="lg:col-start-1 lg:mt-8 lg:rounded-3xl lg:bg-white lg:border lg:border-gray-200/80 lg:shadow-sm lg:px-8 lg:pb-8">
        <section className="mt-8">
          <div className="flex items-start gap-5">
            <div className="shrink-0">
              <div
                className="w-24 h-24 rounded-full bg-gray-200 bg-cover bg-center border-2 border-white shadow-sm"
                style={{ backgroundImage: `url('${displayAvatar}')` }}
                role="img"
                aria-label={`${displayName}'s profile`}
              />
              <button
                onClick={onNavigateToEditProfile}
                className="mt-3 text-brand-dark font-medium text-sm hover:underline cursor-pointer"
              >
                Edit profile
              </button>
            </div>

            <div className="relative pt-3 min-w-0 flex-1">
              <div className="absolute -left-5 top-8 flex items-center">
                <div className="w-4 h-px bg-brand-primary" />
                <div className="w-1.5 h-1.5 bg-brand-primary rounded-full" />
              </div>
              <h2 className="text-xl font-medium text-brand-dark leading-tight truncate">{displayName}</h2>
              <p className="text-brand-secondary text-sm mt-1">{displayRole}</p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 id="appearance-title" className="text-base sm:text-lg text-brand-dark">Appearance</h2>
          <div role="radiogroup" aria-labelledby="appearance-title" className="mt-3 flex gap-1 rounded-2xl bg-gray-200/70 p-1">
            {APPEARANCES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={chosenAppearance === value}
                onClick={() => setAppearance(value)}
                className={`min-h-[44px] flex-1 rounded-xl px-2 text-sm font-semibold cursor-pointer ${
                  chosenAppearance === value ? 'bg-white dark:bg-gray-300 text-brand-dark shadow-xs' : 'text-brand-neutral'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-10 space-y-6">
          {settingsItems.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className="flex items-center w-full text-left gap-4 text-brand-dark text-base sm:text-lg hover:text-brand-accent transition-colors cursor-pointer"
            >
              <span className="text-brand-primary shrink-0">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}

          <a
            href={APP_DOWNLOAD_URL}
            download="gethsemane-app.apk"
            className="flex items-center w-full text-left gap-4 text-brand-dark text-base sm:text-lg hover:text-brand-accent transition-colors cursor-pointer"
          >
            <span className="text-brand-primary shrink-0">
              <DownloadIcon size={24} />
            </span>
            <span>Download the app</span>
          </a>

          <button
            onClick={logout}
            className="flex items-center w-full text-left gap-4 text-red-600 text-base sm:text-lg hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </span>
            <span>Sign out</span>
          </button>
        </section>

        </div>

        {/* Official Ministry Social & Broadcast Channels */}
        <section className="mt-10 rounded-3xl bg-brand-bg/60 border border-gray-200/80 p-5 shadow-sm lg:mt-8 lg:col-start-2 lg:row-start-2">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-green/10 text-brand-green text-[10px] font-bold uppercase tracking-wider">
              Official Media
            </span>
          </div>
          <h2 className="text-sm font-bold text-brand-dark">Gethsemane Kingdom Network International</h2>
          <p className="text-xs text-brand-secondary mt-0.5 mb-4 leading-relaxed">
            Stay connected with audio broadcasts, livestream services, and official ministry lines.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-semibold">
            <a
              href="https://t.me/GKNIOfficial"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-gray-200 text-sky-700 hover:border-sky-300 hover:bg-sky-50/50 shadow-xs transition-all"
            >
              <TelegramIcon size={18} className="text-sky-500 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <div className="truncate">Telegram Channel</div>
                <div className="text-[10px] text-gray-400 font-normal truncate">@GKNIOfficial</div>
              </div>
            </a>

            <a
              href="https://youtube.com/@GKNIOfficial"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-gray-200 text-red-600 hover:border-red-300 hover:bg-red-50/50 shadow-xs transition-all"
            >
              <YouTubeIcon size={18} className="text-red-500 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <div className="truncate">YouTube Official</div>
                <div className="text-[10px] text-gray-400 font-normal truncate">@GKNIOfficial</div>
              </div>
            </a>

            <a
              href="https://www.facebook.com/GKNIOfficial"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-gray-200 text-blue-700 hover:border-blue-300 hover:bg-blue-50/50 shadow-xs transition-all"
            >
              <FacebookIcon size={18} className="text-blue-600 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <div className="truncate">Facebook Page</div>
                <div className="text-[10px] text-gray-400 font-normal truncate">/GKNIOfficial</div>
              </div>
            </a>

            <a
              href="https://www.instagram.com/gkniofficial"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-gray-200 text-pink-700 hover:border-pink-300 hover:bg-pink-50/50 shadow-xs transition-all"
            >
              <InstagramIcon size={18} className="text-pink-600 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <div className="truncate">Instagram Handle</div>
                <div className="text-[10px] text-gray-400 font-normal truncate">@gkniofficial</div>
              </div>
            </a>

            <a
              href="https://wa.me/2349034694585"
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-1 sm:col-span-2 flex items-center gap-2.5 p-3 rounded-2xl bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50/60 shadow-xs transition-all"
            >
              <WhatsAppIcon size={18} className="text-emerald-600 shrink-0" />
              <div className="min-w-0 flex-1 truncate">
                <div className="truncate">Official WhatsApp Helpline</div>
                <div className="text-[10px] text-emerald-600 font-normal truncate">+234 903 469 4585</div>
              </div>
            </a>
          </div>
        </section>

        <section className="mt-8 pt-4 text-center lg:col-span-2">
          <button
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-3 text-brand-accent font-semibold hover:underline cursor-pointer"
          >
            <ShareIcon />
            <span>Share with friends</span>
          </button>
          <nav aria-label="Privacy and terms" className="mt-6 flex flex-wrap justify-center gap-x-6 text-sm">
            {LEGAL_LINKS.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center text-brand-neutral underline hover:text-brand-dark"
              >
                {label}
              </a>
            ))}
          </nav>
        </section>
      </main>

      {showShareModal && <ShareModal onClose={() => setShowShareModal(false)} />}
    </div>
  );
};

export default SettingsPage;
