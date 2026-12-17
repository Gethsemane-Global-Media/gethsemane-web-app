import { getApiBaseUrl } from '../utils/apiConfig';

const urlBase64ToUint8Array = (base64String: string): Uint8Array<ArrayBuffer> => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const isWebPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const fetchVapidPublicKey = async (): Promise<string | null> => {
  try {
    const response = await fetch(`${getApiBaseUrl()}/push/public-key`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    return typeof data.public_key === 'string' && data.public_key ? data.public_key : null;
  } catch (error) {
    console.error('Could not fetch the web push public key', error);
    return null;
  }
};

const saveSubscriptionOnServer = async (
  subscription: PushSubscription,
  userId?: number
): Promise<boolean> => {
  const json = subscription.toJSON();
  try {
    const response = await fetch(`${getApiBaseUrl()}/push/subscriptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
        content_encoding: 'aes128gcm',
        user_id: userId ?? null,
      }),
    });
    return response.ok;
  } catch (error) {
    console.error('Could not save the push subscription on the server', error);
    return false;
  }
};

/**
 * Ask the browser for notification permission, create a push subscription,
 * and save it on the Laravel API. The server then sends the Sunday and
 * Thursday 1:00 PM reminders even when the site is closed.
 */
export const subscribeToServiceReminderPush = async (
  userId?: number,
  options: { requestPermission?: boolean } = { requestPermission: true }
): Promise<boolean> => {
  if (!isWebPushSupported()) return false;

  if (Notification.permission === 'default' && options.requestPermission !== false) {
    try {
      await Notification.requestPermission();
    } catch {
      // The browser refused to show the permission prompt.
    }
  }
  if (Notification.permission !== 'granted') return false;

  const publicKey = await fetchVapidPublicKey();
  if (!publicKey) return false;

  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    return await saveSubscriptionOnServer(subscription, userId);
  } catch (error) {
    console.error('Service reminder push subscription failed', error);
    return false;
  }
};

/** Remove this browser from the server list and drop the push subscription. */
export const unsubscribeFromServiceReminderPush = async (): Promise<void> => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;

    try {
      await fetch(`${getApiBaseUrl()}/push/subscriptions`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
    } catch (error) {
      console.error('Could not remove the push subscription on the server', error);
    }

    await subscription.unsubscribe();
  } catch (error) {
    console.error('Service reminder push unsubscribe failed', error);
  }
};
