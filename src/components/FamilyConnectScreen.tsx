import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  HeartHandshake,
  Info,
  Languages,
  Lock,
  MapPin,
  MessageSquareShare,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
} from 'lucide-react';

import heroIllustration from '../assets/images/family_connect_hero_1795582777592.jpg';
import jaipurBiharIllustration from '../assets/images/jaipur_bihar_family_1795582776620.jpg';

interface FamilyConnectScreenProps {
  onNotifyComingSoon?: () => void;
}

interface ConceptualImageProps {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
}

const ConceptualImage: React.FC<ConceptualImageProps> = ({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  fallbackSubtitle,
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`w-full ${aspectClass} rounded-2xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center p-6 text-center gap-2`}
        aria-label={alt}
      >
        <div className="flex items-center gap-3 text-teal-700">
          <Smartphone className="w-7 h-7" />
          <HeartHandshake className="w-6 h-6 text-slate-600" />
          <Smartphone className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold text-slate-800">{fallbackTitle}</p>
        <p className="text-xs text-slate-600 max-w-xs">{fallbackSubtitle}</p>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${aspectClass} rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

const USER_JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Install VaaniSetu',
    description: 'A family member installs VaaniSetu.',
  },
  {
    step: '02',
    title: 'Create Account',
    description: 'They create their account.',
  },
  {
    step: '03',
    title: 'Send Family Invite',
    description: 'They invite another family member using their registered mobile number.',
  },
  {
    step: '04',
    title: 'Explicit Consent',
    description: 'The invited person accepts the request and provides explicit consent.',
  },
  {
    step: '05',
    title: 'Choose Categories',
    description: 'The account owner selects which messages they want to share.',
  },
  {
    step: '06',
    title: 'Understand Together',
    description:
      'The authorized family member can read and understand the shared messages in their preferred language.',
  },
];

export const FamilyConnectScreen: React.FC<FamilyConnectScreenProps> = ({
  onNotifyComingSoon,
}) => {
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const handleProposedAction = () => {
    const message = 'This feature is currently under development. Stay tuned!';
    setNoticeText(message);
    onNotifyComingSoon?.();
  };

  return (
    <div className="space-y-6">
      {/* Concept Overview Hero */}
      <section className="p-5 sm:p-7 rounded-3xl bg-white border border-slate-200 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <span className="inline-block text-xs font-bold tracking-wide uppercase text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
              COMING SOON – FUTURE VISION
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Family Connect
            </h2>
            <p className="text-base sm:text-lg font-semibold text-slate-800">
              “Technology should bring families closer, even when they live far apart.”
            </p>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              VaaniSetu aims to help family members support each other by understanding
              important digital messages, regardless of language or distance.
            </p>
            <p className="text-xs font-medium text-slate-500">
              Concept preview only · No phone numbers, messages, or personal data are
              connected here.
            </p>
          </div>

          <div className="lg:col-span-6">
            <ConceptualImage
              src={heroIllustration}
              alt="Illustration of an elderly mother and her son connected across cities via smartphones"
              aspectClass="aspect-[16/9]"
              fallbackTitle="Connected Family Devices"
              fallbackSubtitle="Helping loved ones understand important digital messages across cities."
            />
          </div>
        </div>
      </section>

      {/* Inline Development Notice when user taps any proposed capability */}
      {noticeText && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-teal-700 shrink-0" />
            <p className="text-sm font-semibold text-teal-900">{noticeText}</p>
          </div>
          <button
            type="button"
            onClick={() => setNoticeText(null)}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Planned Features (Conceptual Only) */}
      <section aria-label="Planned Features" className="space-y-4">
        <div className="px-1">
          <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Planned Capabilities
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Four ways Family Connect is envisioned to support elders and distant family
            members in the future.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* A. Connect Family Members */}
          <article className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                <UserPlus className="w-5 h-5 text-teal-700" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                A. Connect Family Members
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                In the future, users will be able to connect with their parents, children or
                other family members through their registered mobile numbers.
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleProposedAction}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-left text-sm font-semibold text-slate-800 flex items-center justify-between transition-colors"
              >
                <span>Connect with your Mother</span>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={handleProposedAction}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-left text-sm font-semibold text-slate-800 flex items-center justify-between transition-colors"
              >
                <span>Connect with your Father</span>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={handleProposedAction}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-left text-sm font-semibold text-slate-800 flex items-center justify-between transition-colors"
              >
                <span>Connect with Family Members</span>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>
          </article>

          {/* B. Family Message Sharing */}
          <article className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center">
                <MessageSquareShare className="w-5 h-5 text-sky-700" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                B. Family Message Sharing
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                With the account owner&apos;s explicit permission, selected messages could be
                shared with an authorized family member. Users could choose which message
                categories they want to share.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              {[
                'Banking Alerts',
                'Hospital & Health',
                'Electricity & Bills',
                'Government Notices',
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={handleProposedAction}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs font-semibold text-slate-800 text-left transition-colors"
                >
                  {cat}
                </button>
              ))}
            </div>
          </article>

          {/* C. Understand Messages Together */}
          <article className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                <Languages className="w-5 h-5 text-amber-800" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                C. Understand Messages Together
              </h4>
              <p className="text-sm text-slate-600">Family members could:</p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {[
                  'Read shared messages.',
                  'Translate English messages into Hindi.',
                  'Understand banking notifications.',
                  'Understand government notifications.',
                  'Understand hospital and appointment messages.',
                  'Get simple AI-generated explanations.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={handleProposedAction}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors"
            >
              Preview Shared Explanation Flow
            </button>
          </article>

          {/* D. Privacy and Permission Control */}
          <article className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                D. Privacy and Permission Control
              </h4>
              <p className="text-sm text-slate-600">
                The original account owner would remain in control. Planned privacy options:
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {[
                  'Approve family connection requests.',
                  'Select which message categories can be shared.',
                  'Manage connected family members.',
                  'Revoke access whenever required.',
                  'Maintain secure access permissions.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={handleProposedAction}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors"
            >
              Explore Planned Privacy Controls
            </button>
          </article>
        </div>
      </section>

      {/* Illustrative User Journey (6 Steps) */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
              How Family Connect Could Work
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Illustrative future workflow · Not an operational feature yet
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">6-Step Concept Flow</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {USER_JOURNEY_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className="relative p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-teal-800 tabular-nums">
                  Step {item.step}
                </span>
                {idx < USER_JOURNEY_STEPS.length - 1 && (
                  <ArrowRight
                    className="w-4 h-4 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
              <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Example Scenario: Jaipur & Bihar */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <ConceptualImage
              src={jaipurBiharIllustration}
              alt="Son in Jaipur and Mother in Bihar connected calmly through VaaniSetu across cities"
              aspectClass="aspect-[4/3]"
              fallbackTitle="Jaipur ↔ Bihar"
              fallbackSubtitle="Connected family support across locations"
            />
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Example Scenario</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
              A Son in Jaipur. A Mother in Bihar. One Connected Family.
            </h3>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Imagine a mother who receives important messages in English but is more
              comfortable with Hindi. Her son lives in another city.
            </p>
            <p className="text-sm font-bold text-slate-800">
              In the future, with Family Connect:
            </p>
            <ul className="space-y-2 text-sm text-slate-700">
              {[
                'His mother could authorize him to access selected messages.',
                'He could read those messages remotely.',
                'VaaniSetu could translate and explain them.',
                'He could help his mother understand important notifications.',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleProposedAction}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
              >
                Try Concept Preview
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final Product Positioning */}
      <section className="p-6 rounded-3xl bg-slate-100 border border-slate-200 text-center space-y-2">
        <p className="text-base sm:text-lg font-extrabold text-slate-900">
          “Distance should never become a barrier to understanding.”
        </p>
        <p className="text-sm font-semibold text-teal-800">
          Family Connect – Coming Soon to VaaniSetu.
        </p>
      </section>
    </div>
  );
};
