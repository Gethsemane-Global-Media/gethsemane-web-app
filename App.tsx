import React, { useState, useEffect } from 'react';
import AuthPage from './components/AuthPage';
import MainApp from './components/MainApp';
import SplashScreen from './components/SplashScreen';
import OnboardingPage from './components/OnboardingPage';
import { UserProfileProvider } from './hooks/useUserProfile';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isTestVersion } from './utils/testVersion';

const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading, updateUser } = useAuth();

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <div className="font-sans">
      {isTestVersion && !isAuthenticated && (
        <button
          onClick={() => updateUser({ name: 'Guest', role: 'Community Member' })}
          className="w-full bg-brand-primary text-white text-sm font-semibold py-3 px-4"
        >
          Test version: open it without signing in
        </button>
      )}
      {isAuthenticated ? <MainApp /> : <AuthPage onLoginSuccess={() => {}} />}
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

  if (!onboardingCompleted) {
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