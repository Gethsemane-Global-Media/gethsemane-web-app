import React, { useState, useEffect } from 'react';
import AuthPage from './components/AuthPage';
import MainApp from './components/MainApp';
import SplashScreen from './components/SplashScreen';
import OnboardingPage from './components/OnboardingPage';
import { UserProfileProvider } from './hooks/useUserProfile';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SharedSermonPage } from './components/SharedSermonPage';
import { sharedCode } from './services/guest';
import { AuthView } from './types';
import { isTestVersion } from './utils/testVersion';

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [isTestGuest, setIsTestGuest] = useState(() => {
    if (isTestVersion && window.location.search === '?outside') localStorage.removeItem('testGuest');
    return isTestVersion && localStorage.getItem('testGuest') === 'true';
  });
  const showApp = isAuthenticated || isTestGuest;
  const code = sharedCode();
  // Where a guest with a share link has gone to register or sign in.
  const [door, setDoor] = useState<AuthView | null>(null);

  useEffect(() => {
    const onBack = () => setDoor(null);
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);

  const openDoor = (view: AuthView) => {
    // The browser's Back button leads from here to the sermon again.
    window.history.pushState(null, '');
    window.scrollTo(0, 0);
    setDoor(view);
  };

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <div className="font-sans">
      {/* Netlify's own bar covers the bottom of the screen, where the player sits. */}
      {isTestVersion && <style>{'body > :not(#root):not(script):not(style) { display: none !important; }'}</style>}
      {isTestVersion && !showApp && (!code || door !== null) && (
        <button
          onClick={() => {
            localStorage.setItem('testGuest', 'true');
            setIsTestGuest(true);
          }}
          className="w-full bg-brand-primary text-white text-sm font-semibold py-3 px-4"
        >
          Test version: go on without signing in
        </button>
      )}
      {isTestVersion && showApp && (
        <a href="/test-list/" className="block bg-brand-primary px-4 py-3 text-center text-sm font-semibold text-white underline">
          Test version: open the team’s list of reports
        </a>
      )}
      {showApp ? (
        <MainApp />
      ) : code && door === null ? (
        <SharedSermonPage code={code} onSignIn={openDoor} />
      ) : (
        <AuthPage
          onLoginSuccess={() => {}}
          initialView={(code && door) || undefined}
          onLeave={code ? () => window.history.back() : undefined}
        />
      )}
    </div>
  );
};

const App: React.FC = () => {
  // A share link opens its sermon at once, without the welcome screens.
  const [isShareLink] = useState(() => sharedCode() !== null);
  const [showSplash, setShowSplash] = useState(!isShareLink);
  const [onboardingCompleted, setOnboardingCompleted] = useState(() => {
    return localStorage.getItem('onboardingCompleted') === 'true';
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  const handleOnboardingComplete = () => {
    localStorage.setItem('onboardingCompleted', 'true');
    setOnboardingCompleted(true);
  };

  if (showSplash) {
    return <SplashScreen />;
  }

  if (!onboardingCompleted && !isShareLink && !isTestVersion) {
    return <OnboardingPage onOnboardingComplete={handleOnboardingComplete} />;
  }

  return (
    <AuthProvider>
      <UserProfileProvider>
        <AppContent />
      </UserProfileProvider>
    </AuthProvider>
  );
};

export default App;