import { useSyncExternalStore } from 'react';
import { storedValue } from '../utils/storedValue';

export type Appearance = 'light' | 'dark' | 'device';

/** Light until someone picks dark, or whatever the phone or computer is set to. index.html reads it too. */
export const appearance = storedValue<Appearance>('gethsemane-appearance', (saved) =>
  saved === 'dark' || saved === 'device' ? saved : 'light'
);

const deviceIsDark = window.matchMedia('(prefers-color-scheme: dark)');
const isDarkNow = () => appearance.get() === 'dark' || (appearance.get() === 'device' && deviceIsDark.matches);

const watchDevice = (listener: () => void) => {
  deviceIsDark.addEventListener('change', listener);
  return () => deviceIsDark.removeEventListener('change', listener);
};

/** index.html holds the colors; the class on <html> chooses between them. */
const apply = () => {
  document.documentElement.classList.toggle('dark', isDarkNow());
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDarkNow() ? '#12180E' : '#3F7800');
};
apply();
watchDevice(apply);

export const setAppearance = (next: Appearance) => {
  appearance.set(next);
  apply();
};

export const useIsDark = (): boolean => {
  const chosen = appearance.use();
  const device = useSyncExternalStore(watchDevice, () => deviceIsDark.matches);
  return chosen === 'dark' || (chosen === 'device' && device);
};
