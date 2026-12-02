import React from 'react';
import { CalendarClock, Smartphone, X } from 'lucide-react';
import type { FinanceReminderRecord, LanguageCode } from '../types/vaani';
import {
  formatFinanceDate,
  formatFinanceInr,
} from '../services/autopayRechargeParser';

interface FinanceHomeReminderCardsProps {
  reminders: FinanceReminderRecord[];
  language: LanguageCode;
  onOpenFinanceTab: (tab: 'autopay' | 'recharge') => void;
  onDismiss: (reminder: FinanceReminderRecord) => void;
}

function getDaysRemainingLabel(days: number, language: LanguageCode): string {
  if (language === 'hi') {
    if (days <= 0) return 'आज है';
    if (days === 1) return 'कल (1 दिन बाकी)';
    return `${days} दिन बाकी`;
  }
  if (language === 'en') {
    if (days <= 0) return 'Today';
    if (days === 1) return 'Tomorrow · 1 day left';
    return `${days} days remaining`;
  }
  if (days <= 0) return 'Aaj';
  if (days === 1) return 'Kal · 1 din baaki';
  return `${days} din baaki`;
}

export const FinanceHomeReminderCards: React.FC<FinanceHomeReminderCardsProps> = ({
  reminders,
  language,
  onOpenFinanceTab,
  onDismiss,
}) => {
  const visibleReminders = reminders.filter((rem) => rem.notificationStatus === 'active');
  if (visibleReminders.length === 0) return null;

  return (
    <section
      aria-label="AutoPay and Mobile Recharge Reminders"
      className="space-y-3"
    >
      {visibleReminders.map((rem) => {
        const isAutoPay = rem.reminderType === 'autopay';
        const formattedDate = formatFinanceDate(rem.targetDate);
        const amountLabel =
          rem.amount !== null
            ? formatFinanceInr(rem.amount)
            : rem.mandateLimit !== null && rem.mandateLimit !== undefined
              ? `Up to ${formatFinanceInr(rem.mandateLimit)}`
              : 'Not available';
        const daysLabel = getDaysRemainingLabel(rem.daysRemaining, language);

        return (
          <div
            key={rem.dismissKey}
            data-testid={`finance-reminder-card-${rem.reminderType}`}
            className={`relative rounded-2xl border shadow-xs transition-colors ${
              isAutoPay
                ? 'bg-sky-50/75 border-sky-200 hover:border-sky-300'
                : 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-300'
            }`}
          >
            {/* Top-right Dismiss (×) button — hides from Home Screen only */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(rem);
              }}
              aria-label={`Dismiss ${rem.title} reminder`}
              title="Dismiss reminder from Home Screen"
              className="absolute top-2 right-2 z-10 min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-white/80 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenFinanceTab(isAutoPay ? 'autopay' : 'recharge')}
              className="w-full p-4 sm:px-5 sm:py-4 pr-14 text-left flex items-start gap-3.5 sm:gap-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <div
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 ${
                  isAutoPay
                    ? 'bg-sky-100 border-sky-200 text-sky-900'
                    : 'bg-indigo-100 border-indigo-200 text-indigo-900'
                }`}
              >
                {isAutoPay ? (
                  <CalendarClock className="w-6 h-6" />
                ) : (
                  <Smartphone className="w-6 h-6" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md ${
                      isAutoPay
                        ? 'bg-sky-200/80 text-sky-950'
                        : 'bg-indigo-200/80 text-indigo-950'
                    }`}
                  >
                    {isAutoPay ? 'AutoPay Reminder' : 'Recharge Expiry Alert'}
                  </span>
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {daysLabel}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                  {isAutoPay
                    ? `${rem.serviceOrOperator} AutoPay · ${amountLabel}`
                    : `${rem.serviceOrOperator} Mobile Plan Expiring`}
                </h3>

                <p className="text-sm font-semibold text-slate-800 tabular-nums">
                  {isAutoPay
                    ? `Payment Date: ${formattedDate}${
                        rem.paymentFrequency ? ` · ${rem.paymentFrequency}` : ''
                      }`
                    : `Expires on ${formattedDate}${
                        rem.amount !== null ? ` · Last Plan ${formatFinanceInr(rem.amount)}` : ''
                      }${rem.mobileNumberMasked ? ` · ${rem.mobileNumberMasked}` : ''}`}
                </p>

                {isAutoPay ? (
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {language === 'hi'
                      ? 'यदि आप AutoPay मैंडेट रद्द नहीं करते हैं, तो आपकी सदस्यता अपने आप नवीनीकृत हो जाएगी।'
                      : 'Your subscription will automatically renew unless you cancel the AutoPay mandate.'}
                  </p>
                ) : (
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {language === 'hi'
                      ? 'कॉल या डेटा बाधित होने से बचाने के लिए समय पर रिचार्ज करें। Recharge विवरण देखने के लिए टैप करें।'
                      : 'Recharge before expiry to keep your mobile plan active. Tap to open Mobile Recharge.'}
                  </p>
                )}
              </div>
            </button>
          </div>
        );
      })}
    </section>
  );
};
