export interface AndroidSmsCapabilities {
  runtime: 'web_browser' | 'android_webview_bridge';
  realSmsMonitoringAvailable: boolean;
  requiresAndroidApp: boolean;
  requiredPermissions: Array<{
    name: string;
    purpose: string;
  }>;
  statusMessage: string;
}

interface NativeVaaniAndroidBridge {
  isSmsListenerActive?: () => boolean;
  requestSmsPermissions?: () => Promise<boolean>;
}

export function getAndroidSmsCapabilities(): AndroidSmsCapabilities {
  const bridge =
    typeof window !== 'undefined'
      ? (window as unknown as { VaaniSetuAndroid?: NativeVaaniAndroidBridge })
          .VaaniSetuAndroid
      : undefined;

  if (bridge && typeof bridge.isSmsListenerActive === 'function') {
    return {
      runtime: 'android_webview_bridge',
      realSmsMonitoringAvailable: true,
      requiresAndroidApp: false,
      requiredPermissions: [
        {
          name: 'RECEIVE_SMS / READ_SMS',
          purpose: 'Detect incoming SMS from senders and keywords you choose',
        },
        {
          name: 'POST_NOTIFICATIONS',
          purpose: 'Show instant alerts and play voice/sound when a watched message arrives',
        },
        {
          name: 'BIND_NOTIFICATION_LISTENER_SERVICE',
          purpose: 'Optional fallback to watch banking/app notifications in the background',
        },
      ],
      statusMessage: 'Native Android SMS bridge detected.',
    };
  }

  return {
    runtime: 'web_browser',
    realSmsMonitoringAvailable: false,
    requiresAndroidApp: true,
    requiredPermissions: [
      {
        name: 'RECEIVE_SMS & READ_SMS',
        purpose: 'Read incoming SMS messages in real time on Android devices',
      },
      {
        name: 'NotificationListenerService',
        purpose: 'Monitor expected updates even when the app is in the background',
      },
      {
        name: 'POST_NOTIFICATIONS',
        purpose: 'Trigger immediate sound, vibration, and voice announcements',
      },
    ],
    statusMessage:
      'Running in a web browser: real phone SMS cannot be read directly by browsers. Use Simulated Incoming SMS below to test live matching, or connect read-only Gmail.',
  };
}
