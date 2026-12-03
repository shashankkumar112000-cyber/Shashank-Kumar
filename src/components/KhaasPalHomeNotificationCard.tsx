import React from 'react';
import { Sparkles, X } from 'lucide-react';
import type { KhaasPalInvitation } from '../types/vaani';
import { getCategoryMeta } from '../data/demoKhaasPal';
import { formatKhaasPalDate } from '../services/khaasPalUtils';

interface KhaasPalHomeNotificationCardProps {
  invitations: KhaasPalInvitation[];
  onOpenInvitation: (invitationId: string) => void;
  onDismissNotification: (invitationId: string) => void;
}

export const KhaasPalHomeNotificationCard: React.FC<KhaasPalHomeNotificationCardProps> = ({
  invitations,
  onOpenInvitation,
  onDismissNotification,
}) => {
  const activeInvites = invitations.filter(
    (inv) => inv.isPinnedHomeNotification && !inv.isHomeNotificationDismissed
  );
  if (activeInvites.length === 0) return null;

  return (
    <section aria-label="Special Khaas Pal notifications" className="space-y-3">
      {activeInvites.map((inv) => {
        const catMeta = getCategoryMeta(inv.category);
        return (
          <div
            key={inv.id}
            data-testid={`khaas-pal-home-notification-${inv.id}`}
            className="relative rounded-2xl bg-gradient-to-r from-[#F3ECFF] via-[#FFF4EA] to-[#FFFBEB] border border-purple-200 shadow-xs hover:border-purple-300 transition-colors"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissNotification(inv.id);
              }}
              aria-label={`Dismiss ${inv.eventTitle} invitation notification`}
              title="Dismiss from Home Screen"
              className="absolute top-2 right-2 z-10 min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-white/80 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-700"
            >
              <X className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenInvitation(inv.id)}
              className="w-full p-4 sm:px-5 sm:py-4 pr-14 text-left flex items-start gap-3.5 sm:gap-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-700"
            >
              <div className="w-12 h-12 rounded-2xl bg-white border border-purple-200 flex items-center justify-center shrink-0 mt-0.5 text-2xl shadow-2xs">
                <span aria-hidden="true">{catMeta.badgeEmoji}</span>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-purple-200/80 text-purple-950 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-700" />
                    <span>Khaas Pal Invitation</span>
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {formatKhaasPalDate(inv.eventDate)}
                    {inv.eventTime ? ` · ${inv.eventTime}` : ''}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                  {inv.hostName} sent a special {inv.categoryLabel.toLowerCase()}: {inv.eventTitle}
                </h3>

                <p className="text-xs sm:text-sm text-slate-700 line-clamp-1">
                  {inv.venue} · Tap to open your interactive digital invitation card
                </p>
              </div>
            </button>
          </div>
        );
      })}
    </section>
  );
};
