import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldCheck,
  Smartphone,
  Unplug,
  X,
} from 'lucide-react';
import type { PaymentAppId } from '../types/vaani';
import {
  SUPPORTED_PAYMENT_APPS,
  type AndroidNotificationRuntimeStatus,
} from '../services/androidNotificationBridge';
import { PaymentAppIcon } from './PaymentAppIcon';

interface PaymentNotificationsModalProps {
  isOpen: boolean;
  runtimeStatus: AndroidNotificationRuntimeStatus;
  enabledApps: Record<PaymentAppId, boolean>;
  consentAccepted: boolean;
  onAcceptConsent: (accepted: boolean) => void;
  onToggleApp: (appId: PaymentAppId) => void;
  onOpenAndroidSettings: () => void;
  onRefreshPermissionStatus: () => void;
  onClose: () => void;
}

export const PaymentNotificationsModal: React.FC<PaymentNotificationsModalProps> = ({
  isOpen,
  runtimeStatus,
  enabledApps,
  consentAccepted,
  onAcceptConsent,
  onToggleApp,
  onOpenAndroidSettings,
  onRefreshPermissionStatus,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSystemGranted = runtimeStatus.permissionStatus === 'granted';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-notif-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-teal-800">
              Paisa Ka Hisaab · Android Notification Listener
            </p>
            <h2
              id="payment-notif-modal-title"
              className="text-xl font-extrabold text-slate-900 mt-0.5"
            >
              Connect Payment Apps
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select which payment apps VaaniSetu can watch for incoming and outgoing payment alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment apps connection screen"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Honest Runtime & Permission Banner */}
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 ${
            isSystemGranted
              ? 'bg-emerald-50 border-emerald-200'
              : runtimeStatus.runtime === 'android_native_bridge'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200'
          }`}
        >
          {isSystemGranted ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : runtimeStatus.runtime === 'android_native_bridge' ? (
            <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          ) : (
            <Smartphone className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-2 flex-1">
            <p className="text-sm font-bold text-slate-900">
              {isSystemGranted
                ? 'Android Notification Access: Granted'
                : runtimeStatus.runtime === 'android_native_bridge'
                  ? 'Android Notification Access: Permission Required'
                  : 'Web Browser Mode · Native Android Required'}
            </p>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {runtimeStatus.explanation}
            </p>

            {runtimeStatus.runtime === 'android_native_bridge' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenAndroidSettings}
                  className="min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>
                    {isSystemGranted
                      ? 'Manage Android Notification Settings'
                      : 'Open Android Notification Access Settings'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onRefreshPermissionStatus}
                  className="min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold"
                >
                  Refresh Status
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Clear Permission & Privacy Explanation */}
        <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-teal-950">
            <ShieldCheck className="w-5 h-5 text-teal-800 shrink-0" />
            <span>Why Notification Access is Needed & Your Privacy</span>
          </div>
          <ul className="text-xs sm:text-sm text-teal-950 space-y-1.5 list-disc pl-5">
            <li>
              Uses Android&apos;s official <span className="font-semibold">NotificationListenerService</span> (never Accessibility Service) to read payment alerts from apps you pick.
            </li>
            <li>
              Extracts only amount, Sent/Received direction, sender/recipient name, app name, date/time, and reference ID.
            </li>
            <li>
              <span className="font-semibold">Never collects</span> UPI PINs, bank passwords, OTPs, CVVs, or private chat messages.
            </li>
            <li>
              Notifications are processed locally on your device and you can disconnect any app or pause tracking anytime.
            </li>
          </ul>

          <label className="pt-2 border-t border-teal-200/80 flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => onAcceptConsent(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded border-teal-400 text-teal-700 focus:ring-teal-700 shrink-0"
            />
            <span className="text-xs sm:text-sm font-semibold text-slate-900">
              I understand and give explicit permission for VaaniSetu to read payment notifications from the apps I connect below.
            </span>
          </label>
        </div>

        {/* Supported Payment Applications List */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            Supported Payment Applications
          </h3>

          {SUPPORTED_PAYMENT_APPS.map((app) => {
            const appSelected = Boolean(enabledApps[app.id]);
            const actuallyConnected = isSystemGranted && consentAccepted && appSelected;

            return (
              <div
                key={app.id}
                className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <PaymentAppIcon appId={app.id} />
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900">{app.name}</p>
                    <p className="text-xs text-slate-600">{app.subtitle}</p>
                    <p className="text-xs font-bold mt-1 flex items-center gap-1.5">
                      {actuallyConnected ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span className="text-emerald-800">Connected ✓</span>
                        </>
                      ) : appSelected && !isSystemGranted ? (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span className="text-amber-800">
                            {runtimeStatus.runtime === 'android_native_bridge'
                              ? 'Disconnected · Grant Android notification access above'
                              : 'Disconnected · Native Android app required'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Unplug className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="text-slate-600">Disconnected</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleApp(app.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                    appSelected
                      ? 'border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800'
                      : 'bg-teal-700 hover:bg-teal-800 text-white'
                  }`}
                >
                  {appSelected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
