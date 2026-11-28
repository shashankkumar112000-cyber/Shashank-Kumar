import type {
  AndroidNotificationPermissionStatus,
  IncomingPaymentNotificationPayload,
  PaymentAppId,
} from '../types/vaani';

export interface SupportedPaymentAppMeta {
  id: PaymentAppId;
  name: string;
  shortLabel: string;
  subtitle: string;
  packageNames: string[];
}

export const SUPPORTED_PAYMENT_APPS: SupportedPaymentAppMeta[] = [
  {
    id: 'gpay',
    name: 'Google Pay',
    shortLabel: 'GPay',
    subtitle: 'UPI transfers, merchant payments & received alerts',
    packageNames: ['com.google.android.apps.nbu.paisa.user'],
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    shortLabel: 'PhonePe',
    subtitle: 'UPI payments, wallet transfers & incoming money alerts',
    packageNames: ['com.phonepe.app'],
  },
  {
    id: 'paytm',
    name: 'Paytm',
    shortLabel: 'Paytm',
    subtitle: 'UPI, QR shop payments & Paytm wallet alerts',
    packageNames: ['net.one97.paytm'],
  },
  {
    id: 'other',
    name: 'Other Payment Apps',
    shortLabel: 'UPI',
    subtitle: 'BHIM, Amazon Pay, CRED & supported UPI wallets',
    packageNames: [
      'in.org.npci.upiapp',
      'in.amazon.mShop.android.shopping',
      'com.dreamplug.androidapp',
      'com.mobikwik_new',
      'com.freecharge.android',
    ],
  },
];

interface NativeNotificationBridgeInterface {
  isNotificationAccessGranted?: () => boolean;
  openNotificationAccessSettings?: () => void;
  setConnectedApps?: (enabledAppIdsJson: string) => void;
  setTrackingPaused?: (paused: boolean) => void;
  getQueuedNotificationsJson?: () => string;
  clearQueuedNotifications?: () => void;
}

export interface AndroidNotificationRuntimeStatus {
  runtime: 'android_native_bridge' | 'web_browser';
  nativeBridgeAvailable: boolean;
  permissionStatus: AndroidNotificationPermissionStatus;
  explanation: string;
}

function getNativeBridge(): NativeNotificationBridgeInterface | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as unknown as {
    VaaniSetuAndroidNotifications?: NativeNotificationBridgeInterface;
  };
  const bridge = win.VaaniSetuAndroidNotifications;
  if (bridge && typeof bridge.isNotificationAccessGranted === 'function') {
    return bridge;
  }
  return undefined;
}

export function getAndroidNotificationRuntimeStatus(): AndroidNotificationRuntimeStatus {
  const bridge = getNativeBridge();
  if (!bridge) {
    return {
      runtime: 'web_browser',
      nativeBridgeAvailable: false,
      permissionStatus: 'unavailable_in_browser',
      explanation:
        'You are viewing VaaniSetu in a web browser. Browsers cannot read notifications from Google Pay, PhonePe, or Paytm. Install the VaaniSetu Android app to enable NotificationListenerService access.',
    };
  }

  let granted = false;
  try {
    granted = Boolean(bridge.isNotificationAccessGranted?.());
  } catch {
    granted = false;
  }

  return {
    runtime: 'android_native_bridge',
    nativeBridgeAvailable: true,
    permissionStatus: granted ? 'granted' : 'denied',
    explanation: granted
      ? 'Android Notification Access is granted for VaaniSetu.'
      : 'Android Notification Access is currently disabled. Open Notification Access settings to grant permission.',
  };
}

export function openAndroidNotificationSettings(): boolean {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.openNotificationAccessSettings !== 'function') {
    return false;
  }
  try {
    bridge.openNotificationAccessSettings();
    return true;
  } catch {
    return false;
  }
}

export function syncConnectedAppsToAndroidBridge(
  enabledApps: Record<PaymentAppId, boolean>,
  trackingPaused: boolean
): void {
  const bridge = getNativeBridge();
  if (!bridge) return;

  const activeAppIds = (Object.keys(enabledApps) as PaymentAppId[]).filter(
    (id) => enabledApps[id]
  );

  try {
    bridge.setConnectedApps?.(JSON.stringify(activeAppIds));
    bridge.setTrackingPaused?.(trackingPaused);
  } catch {
    // Ignore native bridge sync failure safely
  }
}

export function drainQueuedAndroidPaymentNotifications(): IncomingPaymentNotificationPayload[] {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.getQueuedNotificationsJson !== 'function') {
    return [];
  }

  try {
    const raw = bridge.getQueuedNotificationsJson();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    bridge.clearQueuedNotifications?.();
    return parsed.filter(
      (item): item is IncomingPaymentNotificationPayload =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        (typeof item.title === 'string' || typeof item.body === 'string')
    );
  } catch {
    return [];
  }
}
