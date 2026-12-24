import React, { useState, useEffect } from 'react';
import AuthPage from './components/AuthPage';
import MainApp from './components/MainApp';
import SplashScreen from './components/SplashScreen';
import OnboardingPage from './components/OnboardingPage';
import { UserProfileProvider } from './hooks/useUserProfile';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isTestVersion } from './utils/testVersion';

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [isTestGuest, setIsTestGuest] = useState(() => isTestVersion && localStorage.getItem('testGuest') === 'true');
  const showApp = isAuthenticated || isTestGuest;

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <div className="font-sans">
      {/* Netlify's own bar covers the bottom of the screen, where the player sits. */}
      {isTestVersion && <style>{'body > :not(#root):not(script):not(style) { display: none !important; }'}</style>}
      {isTestVersion && !showApp && (
        <button
          onClick={() => {
            localStorage.setItem('testGuest', 'true');
            setIsTestGuest(true);
          }}
          className="w-full bg-brand-primary text-white text-sm font-semibold py-3 px-4"
        >
          Test version: open it without signing in
        </button>
      )}
      {showApp ? <MainApp /> : <AuthPage onLoginSuccess={() => {}} />}
    </div>
  );
};

const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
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

  if (!onboardingCompleted && !isTestVersion) {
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