import { useSyncExternalStore } from 'react';

export interface StoredValue<T> {
  get: () => T;
  set: (value: T) => void;
  /** Read the value in a component, which draws again when it changes. */
  use: () => T;
}

/** A value kept on this device and shared by every part of the app that shows it. */
export function storedValue<T>(key: string, parse: (saved: unknown) => T): StoredValue<T> {
  const listeners = new Set<() => void>();
  let value: T | undefined;

  const get = (): T => {
    if (value === undefined) {
      let saved: unknown = null;
      try {
        saved = JSON.parse(window.localStorage.getItem(key) ?? 'null');
      } catch {
        // Nothing usable was saved.
      }
      value = parse(saved);
    }
    return value;
  };

  const set = (next: T) => {
    value = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch (error) {
      console.error(`Could not save ${key}:`, error);
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
