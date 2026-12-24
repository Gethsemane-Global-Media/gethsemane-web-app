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

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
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
      {isAuthenticated ? (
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

  if (!onboardingCompleted && !isShareLink) {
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