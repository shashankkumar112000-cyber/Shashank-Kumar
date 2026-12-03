import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Eye,
  Mail,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  KhaasPalCategoryId,
  KhaasPalContactSuggestion,
  KhaasPalInteractionStyle,
  KhaasPalInvitation,
  KhaasPalThemeColorId,
} from '../types/vaani';
import {
  DEFAULT_VAANISETU_CONTACTS,
  KHAAS_PAL_CATEGORIES,
  KHAAS_PAL_THEMES,
  getCategoryMeta,
  getInteractionOptionsForCategory,
  getTemplatesForCategory,
} from '../data/demoKhaasPal';
import {
  buildKhaasPalShareUrl,
  buildMailtoShareUrl,
  buildWhatsAppShareUrl,
  resizeUploadedInvitationPhoto,
} from '../services/khaasPalUtils';
import { KhaasPalInteractiveExperience } from './KhaasPalInteractiveExperience';
import { VaaniPlaceAutocompleteInput } from './VaaniPlaceAutocompleteInput';

interface KhaasPalCreateWizardProps {
  defaultHostName?: string;
  recentSenders?: string[];
  onSaveInvitation: (invitation: KhaasPalInvitation) => Promise<void> | void;
  onCancel?: () => void;
  onNotify: (message: string) => void;
}

const STEP_LABELS = [
  'Category',
  'Template',
  'Personalize',
  'Experience',
  'Preview',
  'Send & Share',
];

export const KhaasPalCreateWizard: React.FC<KhaasPalCreateWizardProps> = ({
  defaultHostName = '',
  recentSenders = [],
  onSaveInvitation,
  onCancel,
  onNotify,
}) => {
  const [step, setStep] = useState<number>(1);
  const [category, setCategory] = useState<KhaasPalCategoryId>('birthday');
  const initialTemplate = getTemplatesForCategory('birthday')[0];
  const [templateId, setTemplateId] = useState<string>(initialTemplate.id);
  const [themeColor, setThemeColor] = useState<KhaasPalThemeColorId>(
    initialTemplate.recommendedTheme
  );
  const [interactionStyle, setInteractionStyle] = useState<KhaasPalInteractionStyle>(
    initialTemplate.recommendedInteraction
  );

  const [hostName, setHostName] = useState<string>(defaultHostName);
  const [guestName, setGuestName] = useState<string>('');
  const [eventTitle, setEventTitle] = useState<string>(
    getCategoryMeta('birthday').defaultTitle
  );
  const [eventDate, setEventDate] = useState<string>('2026-12-22');
  const [eventTime, setEventTime] = useState<string>('6:30 PM');
  const [venue, setVenue] = useState<string>('');
  const [personalMessage, setPersonalMessage] = useState<string>(
    initialTemplate.defaultMessage
  );
  const [additionalInfo, setAdditionalInfo] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoCaption, setPhotoCaption] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [selectedRecipient, setSelectedRecipient] = useState<string>('Rahul Sharma');
  const [customRecipient, setCustomRecipient] = useState<string>('');
  const [pinToHomeOnSend, setPinToHomeOnSend] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);
  const [previewResetKey, setPreviewResetKey] = useState(0);

  const [stableIdentity] = useState(() => {
    const suffix = Math.random().toString(36).slice(2, 8);
    return {
      id: `kp-${Date.now()}-${suffix}`,
      shareCode: `kp-${Date.now().toString(36)}-${suffix}`,
    };
  });

  const categoryMeta = useMemo(() => getCategoryMeta(category), [category]);
  const templates = useMemo(() => getTemplatesForCategory(category), [category]);
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? templates[0],
    [templates, templateId]
  );
  const interactionOptions = useMemo(
    () => getInteractionOptionsForCategory(category),
    [category]
  );

  const contactSuggestions = useMemo<KhaasPalContactSuggestion[]>(() => {
    const map = new Map<string, KhaasPalContactSuggestion>();
    for (const c of DEFAULT_VAANISETU_CONTACTS) {
      map.set(c.name.toLowerCase(), c);
    }
    for (const sender of recentSenders) {
      const clean = sender.trim();
      if (!clean || map.has(clean.toLowerCase())) continue;
      map.set(clean.toLowerCase(), {
        id: `sender-${clean.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        name: clean,
        contactLabel: 'Recent VaaniSetu Contact',
        source: 'Recent Message',
      });
    }
    return Array.from(map.values()).slice(0, 8);
  }, [recentSenders]);

  const handleSelectCategory = (nextCat: KhaasPalCategoryId) => {
    setCategory(nextCat);
    const meta = getCategoryMeta(nextCat);
    const catTemplates = getTemplatesForCategory(nextCat);
    const firstTpl = catTemplates[0];
    setTemplateId(firstTpl.id);
    setThemeColor(firstTpl.recommendedTheme);
    setInteractionStyle(firstTpl.recommendedInteraction);
    setEventTitle(meta.defaultTitle);
    setPersonalMessage(firstTpl.defaultMessage);
  };

  const handleSelectTemplate = (nextTemplateId: string) => {
    setTemplateId(nextTemplateId);
    const tpl = templates.find((t) => t.id === nextTemplateId);
    if (tpl) {
      setThemeColor(tpl.recommendedTheme);
      setInteractionStyle(tpl.recommendedInteraction);
      setPersonalMessage(tpl.defaultMessage);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const resized = await resizeUploadedInvitationPhoto(file);
      setPhotoDataUrl(resized);
      onNotify('Photo added to your invitation.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to upload photo.';
      onNotify(msg);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const buildDraftInvitation = (overrides?: Partial<KhaasPalInvitation>): KhaasPalInvitation => {
    const nowIso = new Date().toISOString();
    return {
      id: stableIdentity.id,
      shareCode: stableIdentity.shareCode,
      experienceType: 'invitation',
      boxType: 'sent',
      category,
      categoryLabel: categoryMeta.label,
      templateId: selectedTemplate.id,
      templateName: selectedTemplate.name,
      interactionStyle,
      themeColor,
      hostName: hostName.trim() || 'VaaniSetu Host',
      guestName: guestName.trim() || undefined,
      eventTitle: eventTitle.trim() || categoryMeta.defaultTitle,
      eventDate: eventDate || '2026-12-22',
      eventTime: eventTime.trim() || undefined,
      venue: venue.trim() || 'Venue to be confirmed',
      personalMessage: personalMessage.trim() || selectedTemplate.defaultMessage,
      additionalInfo: additionalInfo.trim() || undefined,
      photoDataUrl,
      photoCaption: photoCaption.trim() || undefined,
      rsvpStatus: 'pending',
      receivedDateLabel: 'Just now',
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...overrides,
    };
  };

  const validateStep3 = (): boolean => {
    if (!hostName.trim()) {
      onNotify('Please enter Host Name.');
      return false;
    }
    if (!eventTitle.trim()) {
      onNotify('Please enter Event Title.');
      return false;
    }
    if (!eventDate.trim()) {
      onNotify('Please choose Event Date.');
      return false;
    }
    if (!venue.trim()) {
      onNotify('Please enter Venue.');
      return false;
    }
    if (!personalMessage.trim()) {
      onNotify('Please write a personal message.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 3 && !validateStep3()) return;
    setStep((s) => Math.min(6, s + 1));
  };

  const handleBack = () => {
    if (step === 1) {
      onCancel?.();
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  const finalizeAndSave = async (
    channel: 'vaanisetu' | 'link' | 'whatsapp' | 'email' | 'draft'
  ) => {
    if (!validateStep3()) {
      setStep(3);
      return;
    }
    setSaving(true);
    try {
      const recipientText = customRecipient.trim() || selectedRecipient.trim();
      const inv = buildDraftInvitation({
        boxType: channel === 'draft' ? 'draft' : 'sent',
        sentChannel: channel === 'draft' ? undefined : channel,
        recipientContact: recipientText || undefined,
        isPinnedHomeNotification: channel === 'vaanisetu' ? pinToHomeOnSend : false,
        isHomeNotificationDismissed: false,
      });
      await onSaveInvitation(inv);

      const url = buildKhaasPalShareUrl(inv.shareCode);
      if (channel === 'link') {
        try {
          await navigator.clipboard?.writeText(url);
        } catch {
          // ignore clipboard restrictions
        }
        onNotify('Invitation saved and share link copied!');
      } else if (channel === 'vaanisetu') {
        onNotify(
          recipientText
            ? `Invitation sent through VaaniSetu to ${recipientText}!`
            : 'Invitation sent through VaaniSetu!'
        );
      } else if (channel === 'draft') {
        onNotify('Invitation saved as draft.');
      } else {
        onNotify('Invitation saved and ready to share!');
      }
    } finally {
      setSaving(false);
    }
  };

  const previewInvitation = buildDraftInvitation();
  const shareUrl = buildKhaasPalShareUrl(previewInvitation.shareCode);

  return (
    <div className="space-y-5">
      {/* Stepper Header */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#F3ECFF] via-[#FFF4EA] to-[#FFFBEB] border border-purple-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
              Step {step} of 6 · {STEP_LABELS[step - 1]}
            </p>
            <h3 className="text-lg font-extrabold text-slate-900">
              Create Your Digital Invitation
            </h3>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/80 hover:bg-white border border-purple-200 text-xs font-bold text-slate-800 transition-colors"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-6 gap-1.5" aria-label="Wizard progress">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (num <= step) setStep(num);
                }}
                disabled={num > step}
                className={`py-1.5 px-1 rounded-xl text-[11px] font-bold transition-colors truncate ${
                  active
                    ? 'bg-purple-700 text-white'
                    : done
                      ? 'bg-purple-200/80 text-purple-950 hover:bg-purple-200'
                      : 'bg-white/60 text-slate-500 cursor-not-allowed'
                }`}
                title={label}
              >
                {num}. {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1: Event Category */}
      {step === 1 && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {KHAAS_PAL_CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    selected
                      ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-600/20 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="text-2xl shrink-0 leading-none mt-0.5" aria-hidden="true">
                    {cat.badgeEmoji}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900">{cat.label}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{cat.tagline}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Step 2: Choose Template */}
      {step === 2 && (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">
            Curated templates for <span className="font-bold text-slate-900">{categoryMeta.label}</span>:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {templates.map((tpl) => {
              const selected = selectedTemplate.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`p-4 rounded-2xl border text-left transition-all space-y-2 ${
                    selected
                      ? 'bg-gradient-to-br from-[#F3ECFF] to-[#FFF4EA] border-purple-600 ring-2 ring-purple-600/20 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-slate-900">{tpl.name}</span>
                    {selected && (
                      <span className="w-6 h-6 rounded-full bg-purple-700 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">{tpl.subtitle}</p>
                  <p className="text-[11px] font-semibold text-purple-800">{tpl.previewHint}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Step 3: Personalize Invitation */}
      {step === 3 && (
        <section className="p-4 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Host Name *</span>
              <input
                type="text"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                maxLength={100}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Guest Name (Optional)</span>
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Amit & Family"
                maxLength={100}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">Event Title *</span>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="e.g. Birthday Celebration"
                maxLength={140}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Event Date *</span>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Event Time</span>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                placeholder="e.g. 6:30 PM"
                maxLength={32}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <div className="block space-y-1.5 sm:col-span-2">
              <label htmlFor="kp-venue-input" className="block text-xs font-bold text-slate-700">
                Venue *
              </label>
              <VaaniPlaceAutocompleteInput
                inputId="kp-venue-input"
                value={venue}
                onChangeValue={setVenue}
                onSelectPlace={(place) => {
                  const formatted =
                    place.formattedAddress && !place.formattedAddress.startsWith(place.displayName)
                      ? `${place.displayName}, ${place.formattedAddress}`
                      : place.formattedAddress || place.displayName;
                  setVenue(formatted.slice(0, 180));
                }}
                placeholder="Search venue or address (e.g. Rambagh Lawn, Jaipur)"
                ariaLabel="Event venue"
              />
            </div>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">Personal Message *</span>
              <textarea
                rows={3}
                value={personalMessage}
                onChange={(e) => setPersonalMessage(e.target.value)}
                maxLength={1500}
                className="w-full p-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-bold text-slate-700">
                Additional Information (Dress code, Dinner timing, Landmark)
              </span>
              <input
                type="text"
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Optional note for guests"
                maxLength={400}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              />
            </label>
          </div>

          {/* Theme Color Picker */}
          <div className="pt-2 space-y-2">
            <p className="text-xs font-bold text-slate-700">Theme Colour</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {KHAAS_PAL_THEMES.map((t) => {
                const selected = t.id === themeColor;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeColor(t.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                      selected
                        ? 'border-purple-700 ring-2 ring-purple-600/20 bg-purple-50/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border shrink-0"
                      style={{ backgroundColor: t.accentHex, borderColor: t.borderHex }}
                    />
                    <span className="text-xs font-bold text-slate-800 truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Photo Upload */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-700">Optional Keepsake Photo</p>
                <p className="text-xs text-slate-500">
                  Add a photo for Photo Memory or personalised cards
                </p>
              </div>
              <label className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-950 text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>{uploadingPhoto ? 'Optimizing...' : photoDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoChange(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {photoDataUrl && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3">
                <img
                  src={photoDataUrl}
                  alt="Uploaded invitation keepsake"
                  className="w-20 h-20 object-cover rounded-xl border border-white shadow-xs"
                />
                <div className="flex-1 min-w-[180px] space-y-2">
                  <input
                    type="text"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Photo caption (optional)"
                    maxLength={140}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl(undefined);
                      setPhotoCaption('');
                    }}
                    className="text-xs font-bold text-rose-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove photo</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Step 4: Interactive Experience Selection */}
      {step === 4 && (
        <section className="space-y-3">
          <p className="text-sm text-slate-600">
            Choose how your guest will unlock and experience this {categoryMeta.label.toLowerCase()}:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {interactionOptions.map((opt) => {
              const selected = opt.id === interactionStyle;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInteractionStyle(opt.id)}
                  className={`p-4 rounded-2xl border text-left transition-all space-y-1.5 ${
                    selected
                      ? 'bg-gradient-to-br from-[#F3ECFF] to-[#FFF4EA] border-purple-600 ring-2 ring-purple-600/20 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-slate-900">{opt.title}</span>
                    {selected && (
                      <span className="w-6 h-6 rounded-full bg-purple-700 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">{opt.description}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Step 5: Live Preview */}
      {step === 5 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-700 inline-flex items-center gap-2">
              <Eye className="w-4 h-4 text-purple-700" />
              <span>Test the exact interactive reveal your guests will receive:</span>
            </p>
            <button
              type="button"
              onClick={() => setPreviewResetKey((k) => k + 1)}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold transition-colors"
            >
              Reset Preview
            </button>
          </div>
          <KhaasPalInteractiveExperience
            key={previewResetKey}
            invitation={previewInvitation}
            mode="preview"
            onNotify={onNotify}
          />
        </section>
      )}

      {/* Step 6: Send / Save / Share */}
      {step === 6 && (
        <section className="p-4 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-5">
          <div className="space-y-2">
            <h4 className="text-base font-extrabold text-slate-900">
              1. Send directly through VaaniSetu
            </h4>
            <p className="text-xs sm:text-sm text-slate-600">
              Pick a contact or enter a name so the interactive notification card appears inside VaaniSetu.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {contactSuggestions.map((c) => {
                const active = selectedRecipient === c.name && !customRecipient.trim();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedRecipient(c.name);
                      setCustomRecipient('');
                    }}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                      active
                        ? 'bg-purple-700 border-purple-700 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={customRecipient}
              onChange={(e) => setCustomRecipient(e.target.value)}
              placeholder="Or type custom recipient name / email / phone"
              maxLength={140}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white mt-2"
            />

            <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pinToHomeOnSend}
                onChange={(e) => setPinToHomeOnSend(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
              <span className="text-xs sm:text-sm font-semibold text-slate-800">
                Show interactive invitation notification on Home Screen
              </span>
            </label>

            <div className="pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void finalizeAndSave('vaanisetu')}
                data-testid="khaas-pal-send-vaanisetu-btn"
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-700 to-amber-600 hover:from-purple-800 hover:to-amber-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{saving ? 'Sending...' : 'Send through VaaniSetu'}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-base font-extrabold text-slate-900">
              2. Share Outside VaaniSetu or Save Draft
            </h4>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void finalizeAndSave('link')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>Save & Copy Shareable Link</span>
              </button>

              <a
                href={buildWhatsAppShareUrl(previewInvitation, shareUrl)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void finalizeAndSave('whatsapp');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Save & Share via WhatsApp</span>
              </a>

              <a
                href={buildMailtoShareUrl(previewInvitation, shareUrl)}
                onClick={() => {
                  void finalizeAndSave('email');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>Save & Share via Email</span>
              </a>

              <button
                type="button"
                disabled={saving}
                onClick={() => void finalizeAndSave('draft')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Save as Draft</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Wizard Footer Controls */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={handleBack}
          className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{step === 1 ? 'Cancel' : 'Previous'}</span>
        </button>

        {step < 6 && (
          <button
            type="button"
            onClick={handleNext}
            className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <span>Next Step</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
