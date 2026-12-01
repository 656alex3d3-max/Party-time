export type SystemPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

let swRegistration: ServiceWorkerRegistration | null = null;

export async function initNotificationServiceWorker(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    // Service worker registration may fail in restricted sandboxed previews; fallback to Notification API still works.
  }
}

export function getNotificationPermissionState(): SystemPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestSystemNotificationPermission(): Promise<SystemPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || 'denied';
  }
}

export async function dispatchToNotificationBar(params: {
  title: string;
  body: string;
  tag: string;
  requireInteraction?: boolean;
}): Promise<{ delivered: boolean }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { delivered: false };
  }

  if (Notification.permission !== 'granted') {
    return { delivered: false };
  }

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: params.body,
    tag: params.tag,
    requireInteraction: params.requireInteraction ?? false,
    renotify: true,
    vibrate: [200, 100, 200],
  };

  try {
    if (swRegistration) {
      await swRegistration.showNotification(params.title, options);
      return { delivered: true };
    }
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        swRegistration = reg;
        await reg.showNotification(params.title, options);
        return { delivered: true };
      }
    }
  } catch {
    // Fallback to direct Notification constructor below
  }

  try {
    const notif = new Notification(params.title, {
      body: params.body,
      tag: params.tag,
      requireInteraction: params.requireInteraction ?? false,
    });
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return { delivered: true };
  } catch {
    return { delivered: false };
  }
}
