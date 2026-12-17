import { useCallback, useEffect, useState } from 'react';
import { subscribeToServiceReminderPush } from '../services/webPushService';

export interface ServiceReminderSlot {
  /** Date.getDay(): 0 = Sunday, 4 = Thursday. */
  dayIndex: number;
  /** Reminder time: 1:00 PM on both service days. */
  reminderHour: number;
  reminderMinute: number;
  title: string;
  /** Service start time shown in the message. */
  timeLabel: string;
  body: string;
}

/**
 * Weekly service reminders: a 1:00 PM reminder on Sunday (service at 5:00 PM)
 * and Thursday (service at 6:00 PM).
 */
export const SERVICE_REMINDERS: ServiceReminderSlot[] = [
  {
    dayIndex: 0,
    reminderHour: 13,
    reminderMinute: 0,
    title: 'Sunday Service',
    timeLabel: '5:00 PM',
    body: 'Prepare for Sunday Service today at 5:00 PM.',
  },
  {
    dayIndex: 4,
    reminderHour: 13,
    reminderMinute: 0,
    title: 'Thursday Service',
    timeLabel: '6:00 PM',
    body: 'Prepare for Thursday Service today at 6:00 PM.',
  },
];

export interface ServiceReminderSettings {
  enabled: boolean;
}

const SERVICE_REMINDER_KEY = 'serviceReminderSettings';
const DISMISSED_PREFIX = 'serviceReminderDismissed-';
const dateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getStoredServiceReminderSettings = (): ServiceReminderSettings => {
  try {
    const raw = window.localStorage.getItem(SERVICE_REMINDER_KEY);
    if (!raw) return { enabled: true };
    const parsed = JSON.parse(raw) as Partial<ServiceReminderSettings>;
    return { enabled: parsed.enabled !== false };
  } catch {
    return { enabled: true };
  }
};

export const useServiceReminderSettings = (): [
  ServiceReminderSettings,
  (enabled: boolean) => void,
] => {
  const [settings, setSettings] = useState<ServiceReminderSettings>(
    getStoredServiceReminderSettings
  );

  const setEnabled = useCallback((enabled: boolean) => {
    const next = { enabled };
    try {
      window.localStorage.setItem(SERVICE_REMINDER_KEY, JSON.stringify(next));
    } catch (error) {
      console.error('Error writing service reminder settings', error);
    }
    setSettings(next);
  }, []);

  return [settings, setEnabled];
};

/** Returns today's service slot once 1:00 PM has arrived, otherwise null. */
export const getTodaysServiceSlot = (now: Date = new Date()): ServiceReminderSlot | null => {
  const slot = SERVICE_REMINDERS.find((s) => s.dayIndex === now.getDay());
  if (!slot) return null;
  const start = new Date(now);
  start.setHours(slot.reminderHour, slot.reminderMinute, 0, 0);
  return now.getTime() >= start.getTime() ? slot : null;
};

/** Returns the next service slot and its local Date. */
export const getNextServiceSlot = (now: Date = new Date()): { slot: ServiceReminderSlot; date: Date } => {
  let best: { slot: ServiceReminderSlot; date: Date } | null = null;
  for (const slot of SERVICE_REMINDERS) {
    const date = new Date(now);
    const daysAhead = (slot.dayIndex - now.getDay() + 7) % 7;
    date.setDate(now.getDate() + daysAhead);
    date.setHours(slot.reminderHour, slot.reminderMinute, 0, 0);
    if (date.getTime() <= now.getTime()) {
      date.setDate(date.getDate() + 7);
    }
    if (!best || date.getTime() < best.date.getTime()) {
      best = { slot, date };
    }
  }
  return best!;
};

const isDismissed = (now: Date): boolean => {
  try {
    return window.localStorage.getItem(DISMISSED_PREFIX + dateKey(now)) === 'true';
  } catch {
    return false;
  }
};

/**
 * Keeps this browser subscribed to web push while service reminders are on.
 * The Laravel API sends the 1:00 PM reminders on Sunday and Thursday, so they
 * arrive even when the site is closed. It never shows a permission prompt;
 * the settings page asks for permission when the user saves the switch.
 */
export const useServiceReminderPush = (enabled: boolean, userId?: number): void => {
  useEffect(() => {
    if (!enabled) return;
    void subscribeToServiceReminderPush(userId, { requestPermission: false });
  }, [enabled, userId]);
};

interface ServiceReminderBannerState {
  slot: ServiceReminderSlot | null;
  dismiss: () => void;
}

/**
 * In-app banner shown on Sunday and Thursday from 1:00 PM until the user
 * dismisses it for that day.
 */
export const useServiceReminderBanner = (enabled: boolean): ServiceReminderBannerState => {
  const [, setRevision] = useState(0);
  const [dismissed, setDismissed] = useState(() => isDismissed(new Date()));

  useEffect(() => {
    const interval = window.setInterval(() => {
      setDismissed(isDismissed(new Date()));
      setRevision((r) => r + 1);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(DISMISSED_PREFIX + dateKey(new Date()), 'true');
    } catch (error) {
      console.error('Error writing service reminder dismissal', error);
    }
    setDismissed(true);
  }, []);

  const slot = enabled && !dismissed ? getTodaysServiceSlot() : null;
  return { slot, dismiss };
};
