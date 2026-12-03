import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  Copy,
  Eye,
  HeartHandshake,
  Inbox,
  MapPin,
  PartyPopper,
  Plus,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type {
  KhaasPalFilterTab,
  KhaasPalInvitation,
} from '../types/vaani';
import {
  KHAAS_PAL_FUTURE_MODULES,
  getCategoryMeta,
  getThemeOption,
} from '../data/demoKhaasPal';
import {
  buildKhaasPalShareUrl,
  formatKhaasPalDate,
  getRsvpStatusBadgeMeta,
  matchesKhaasPalFilterTab,
} from '../services/khaasPalUtils';
import { KhaasPalCreateWizard } from './KhaasPalCreateWizard';

interface KhaasPalScreenProps {
  invitations: KhaasPalInvitation[];
  initialTab?: 'received' | 'create' | 'sent';
  defaultHostName?: string;
  recentSenders?: string[];
  onOpenInvitation: (invitationId: string) => void;
  onSaveCreatedInvitation: (invitation: KhaasPalInvitation) => Promise<void> | void;
  onDeleteInvitation: (invitationId: string) => Promise<void> | void;
  onToggleHomePin: (invitationId: string) => void;
  onNotify: (message: string) => void;
}

const RECEIVED_FILTERS: Array<{ id: KhaasPalFilterTab; label: string }> = [
  { id: 'all', label: 'All Invitations' },
  { id: 'birthdays', label: 'Birthdays' },
  { id: 'weddings', label: 'Weddings' },
  { id: 'anniversaries', label: 'Anniversaries' },
  { id: 'housewarming', label: 'Housewarming' },
  { id: 'other', label: 'Other Events' },
];

export const KhaasPalScreen: React.FC<KhaasPalScreenProps> = ({
  invitations,
  initialTab = 'received',
  defaultHostName = '',
  recentSenders = [],
  onOpenInvitation,
  onSaveCreatedInvitation,
  onDeleteInvitation,
  onToggleHomePin,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'received' | 'create' | 'sent'>(initialTab);
  const [filterTab, setFilterTab] = useState<KhaasPalFilterTab>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const receivedInvitations = useMemo(
    () =>
      invitations.filter(
        (inv) => inv.boxType === 'received' && matchesKhaasPalFilterTab(inv.category, filterTab)
      ),
    [invitations, filterTab]
  );

  const sentOrDraftInvitations = useMemo(
    () => invitations.filter((inv) => inv.boxType === 'sent' || inv.boxType === 'draft'),
    [invitations]
  );

  const totalReceivedCount = useMemo(
    () => invitations.filter((inv) => inv.boxType === 'received').length,
    [invitations]
  );

  const handleCopyShareLink = async (inv: KhaasPalInvitation) => {
    const shareUrl = buildKhaasPalShareUrl(inv.shareCode || inv.id);
    try {
      await navigator.clipboard?.writeText(shareUrl);
      onNotify('Share link copied to clipboard!');
    } catch {
      onNotify(`Share link: ${shareUrl}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="p-5 sm:p-7 rounded-3xl bg-gradient-to-br from-[#F3ECFF] via-[#FFF4EA] to-[#FFFBEB] border border-purple-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/80 border border-purple-200 text-purple-900 text-[11px] font-extrabold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Khaas Pal · खास पल</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Khaas Pal
          </h2>
          <p className="text-sm sm:text-base font-medium text-slate-700">
            Ab apne messages ko banayein kuch khaas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('create')}
          data-testid="khaas-pal-create-cta"
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-700 to-amber-600 hover:from-purple-800 hover:to-amber-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm shrink-0 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Create Invitation</span>
        </button>
      </section>

      {/* Main Section Tabs */}
      <div
        role="tablist"
        aria-label="Khaas Pal sections"
        className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'received'}
          onClick={() => setActiveTab('received')}
          className={`flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'received'
              ? 'bg-purple-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>Received ({totalReceivedCount})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'create'}
          onClick={() => setActiveTab('create')}
          className={`flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'create'
              ? 'bg-purple-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Create Invitation</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sent'}
          onClick={() => setActiveTab('sent')}
          className={`flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'sent'
              ? 'bg-purple-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Created & Sent ({sentOrDraftInvitations.length})</span>
        </button>
      </div>

      {/* Tab 1: Received Invitations */}
      {activeTab === 'received' && (
        <section className="space-y-4">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2" aria-label="Filter received invitations">
            {RECEIVED_FILTERS.map((f) => {
              const selected = filterTab === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterTab(f.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                    selected
                      ? 'bg-purple-700 border-purple-700 text-white'
                      : 'bg-white hover:bg-purple-50 border-slate-200 text-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {receivedInvitations.length === 0 ? (
            <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
              <PartyPopper className="w-10 h-10 text-purple-700 mx-auto" />
              <h3 className="text-lg font-extrabold text-slate-900">
                No invitations in this category yet
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Switch filters above or create a personalised invitation to share with your loved ones.
              </p>
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className="min-h-[44px] px-5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold"
              >
                Show All Invitations
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {receivedInvitations.map((inv) => {
                const catMeta = getCategoryMeta(inv.category);
                const theme = getThemeOption(inv.themeColor);
                const rsvpBadge = getRsvpStatusBadgeMeta(inv.rsvpStatus);
                return (
                  <article
                    key={inv.id}
                    data-testid={`khaas-pal-card-${inv.id}`}
                    className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 shadow-xs transition-shadow hover:shadow-md ${theme.bgClass}`}
                    style={{ borderColor: theme.borderHex }}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 ${theme.badgeClass}`}
                        >
                          <span aria-hidden="true">{catMeta.badgeEmoji}</span>
                          <span>{inv.categoryLabel}</span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          {inv.isDemo && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-slate-800 text-white">
                              Demo Sample
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${rsvpBadge.className}`}
                          >
                            {rsvpBadge.label}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                          {inv.eventTitle}
                        </h3>
                        <p className="text-sm font-bold text-slate-700 mt-0.5 inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-purple-700" />
                          <span>From {inv.hostName}</span>
                        </p>
                      </div>

                      <p className="text-sm text-slate-700 line-clamp-2 leading-relaxed">
                        {inv.personalMessage}
                      </p>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-purple-700" />
                          {formatKhaasPalDate(inv.eventDate)}
                          {inv.eventTime ? ` · ${inv.eventTime}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-700" />
                          {inv.venue}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-black/10 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-600">
                        Received: {inv.receivedDateLabel}
                      </span>

                      <button
                        type="button"
                        onClick={() => onOpenInvitation(inv.id)}
                        data-testid={`open-inv-${inv.id}`}
                        className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-900 hover:bg-purple-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
                      >
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Open Invitation</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Create Invitation Wizard */}
      {activeTab === 'create' && (
        <KhaasPalCreateWizard
          defaultHostName={defaultHostName}
          recentSenders={recentSenders}
          onSaveInvitation={async (inv) => {
            await onSaveCreatedInvitation(inv);
            setActiveTab('sent');
          }}
          onCancel={() => setActiveTab('received')}
          onNotify={onNotify}
        />
      )}

      {/* Tab 3: Created & Sent Invitations */}
      {activeTab === 'sent' && (
        <section className="space-y-4">
          {sentOrDraftInvitations.length === 0 ? (
            <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
              <Send className="w-10 h-10 text-purple-700 mx-auto" />
              <h3 className="text-lg font-extrabold text-slate-900">
                No created invitations yet
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Design an interactive Birthday, Wedding, Housewarming, or Anniversary experience in seconds.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="min-h-[44px] px-5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold"
              >
                Create Your First Invitation
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {sentOrDraftInvitations.map((inv) => {
                const rsvpBadge = getRsvpStatusBadgeMeta(inv.rsvpStatus);
                const catMeta = getCategoryMeta(inv.category);
                const channelLabel =
                  inv.boxType === 'draft'
                    ? 'Draft'
                    : inv.sentChannel === 'vaanisetu'
                      ? 'Sent via VaaniSetu'
                      : inv.sentChannel === 'whatsapp'
                        ? 'Shared via WhatsApp'
                        : inv.sentChannel === 'email'
                          ? 'Shared via Email'
                          : 'Shareable Link';

                return (
                  <article
                    key={inv.id}
                    className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-purple-50 text-purple-900 border border-purple-200">
                            {catMeta.badgeEmoji} {inv.categoryLabel}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800">
                            {channelLabel}
                          </span>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${rsvpBadge.className}`}
                          >
                            Guest RSVP: {rsvpBadge.label}
                          </span>
                        </div>

                        <h3 className="text-lg font-extrabold text-slate-900">
                          {inv.eventTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600">
                          Host: <span className="font-semibold text-slate-900">{inv.hostName}</span>
                          {inv.recipientContact ? ` · To: ${inv.recipientContact}` : ''}
                          {` · ${formatKhaasPalDate(inv.eventDate)}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenInvitation(inv.id)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Open Experience</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(inv)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </button>

                        {inv.boxType === 'sent' && (
                          <button
                            type="button"
                            onClick={() => onToggleHomePin(inv.id)}
                            className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5"
                            title={
                              inv.isPinnedHomeNotification && !inv.isHomeNotificationDismissed
                                ? 'Hide Home Screen notification'
                                : 'Show on Home Screen'
                            }
                          >
                            {inv.isPinnedHomeNotification && !inv.isHomeNotificationDismissed ? (
                              <>
                                <BellOff className="w-3.5 h-3.5" />
                                <span>Hide Home Alert</span>
                              </>
                            ) : (
                              <>
                                <Bell className="w-3.5 h-3.5" />
                                <span>Pin to Home</span>
                              </>
                            )}
                          </button>
                        )}

                        {confirmDeleteId === inv.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteInvitation(inv.id);
                              }}
                              className="min-h-[40px] px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(inv.id)}
                            aria-label={`Delete ${inv.eventTitle}`}
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Future Expansion Shelf (Experience-based communication roadmap) */}
      <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5 text-purple-700" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Expanding Khaas Pal Experiences
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Beyond digital invitations — new interactive ways to celebrate and express care on VaaniSetu.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {KHAAS_PAL_FUTURE_MODULES.map((mod) => (
            <div
              key={mod.id}
              className="p-3.5 rounded-2xl bg-gradient-to-br from-[#FAF5FF] to-[#FFF7ED] border border-purple-100 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900">{mod.title}</span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-white border border-purple-200 text-purple-800 shrink-0">
                  {mod.statusLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{mod.subtitle}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
