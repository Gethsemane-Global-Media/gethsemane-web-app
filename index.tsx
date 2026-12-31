import React from 'react';
import ReactDOM from 'react-dom/client';
import './hooks/useAppearance';
import App from './App';
import { getPlayer } from './services/audioPlayer';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
  let refreshing = false;
  let isFirstVisit = !navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // On a first visit the page already is the newest version.
    if (isFirstVisit) {
      isFirstVisit = false;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    // Never cut a message off for an update: it comes when the sound stops.
    const reload = () => {
      const { status } = getPlayer();
      if (status === 'playing' || status === 'loading') window.setTimeout(reload, 5000);
      else window.location.reload();
    };
    reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('ServiceWorker registration successful with scope: ', registration.scope);

        // Keep a copy of the app itself on the device, so it opens without internet.
        void navigator.serviceWorker.ready.then((ready) =>
          ready.active?.postMessage({ type: 'KEEP_APP', stylesWork: 'tailwind' in window })
        );

        // Actively check for service worker updates immediately & every 15 minutes
        registration.update();
        setInterval(() => {
          registration.update();
        }, 15 * 60 * 1000);

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          }
        });
      })
      .catch((err) => {
        console.log('ServiceWorker registration failed: ', err);
      });
  });
}

