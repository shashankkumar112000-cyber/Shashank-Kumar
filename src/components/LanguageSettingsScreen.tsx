import React, { useEffect } from 'react';
import { Check, Minus, Plus, RotateCcw, Volume2 } from 'lucide-react';
import type { LanguageCode } from '../types/vaani';
import { SUPPORTED_LANGUAGES } from '../data/demoData';
import {
  MAX_SPEECH_RATE,
  MIN_SPEECH_RATE,
  SPEECH_RATE_STEP,
  formatSpeechRate,
  normalizeSpeechRate,
  speakText,
  stopSpeaking,
} from '../services/voiceService';

interface LanguageSettingsScreenProps {
  language: LanguageCode;
  speechRate: number;
  autoSpeak: boolean;
  onSelectLanguage: (lang: LanguageCode) => void;
  onChangeSpeechRate: (rate: number) => void;
  onToggleAutoSpeak: () => void;
  onRequestResetDashboardLayout?: () => void;
  isCustomDashboardOrder?: boolean;
}

export const LanguageSettingsScreen: React.FC<LanguageSettingsScreenProps> = ({
  language,
  speechRate,
  autoSpeak,
  onSelectLanguage,
  onChangeSpeechRate,
  onToggleAutoSpeak,
  onRequestResetDashboardLayout,
  isCustomDashboardOrder = false,
}) => {
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const formattedSpeed = formatSpeechRate(speechRate);
  const canDecrease = speechRate > MIN_SPEECH_RATE;
  const canIncrease = speechRate < MAX_SPEECH_RATE;
  return (
    <div className="space-y-5">
      {/* Voice Preferences */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Voice & Accessibility Settings
        </h2>

        <div className="py-2 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label
                htmlFor="voice-speed-slider"
                className="text-base font-bold text-slate-900 block"
              >
                Voice Playback Speed
              </label>
              <p className="text-sm text-slate-600">
                Slide left for slower or right for faster listening
              </p>
            </div>
            <span
              className="min-h-[40px] px-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 font-extrabold text-sm flex items-center whitespace-nowrap tabular-nums shrink-0"
              aria-live="polite"
            >
              {formattedSpeed}× Speed
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!canDecrease}
              onClick={() =>
                onChangeSpeechRate(normalizeSpeechRate(speechRate - SPEECH_RATE_STEP))
              }
              aria-label="Decrease voice speed"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-slate-100 text-slate-800 flex items-center justify-center shrink-0 transition-colors"
            >
              <Minus className="w-5 h-5" />
            </button>

            <input
              id="voice-speed-slider"
              type="range"
              min={MIN_SPEECH_RATE}
              max={MAX_SPEECH_RATE}
              step={SPEECH_RATE_STEP}
              value={speechRate}
              onChange={(e) =>
                onChangeSpeechRate(normalizeSpeechRate(parseFloat(e.target.value)))
              }
              aria-label="Voice playback speed"
              aria-valuetext={`${formattedSpeed}× Speed`}
              className="flex-1 h-3 bg-slate-200 rounded-lg accent-teal-700 cursor-pointer"
            />

            <button
              type="button"
              disabled={!canIncrease}
              onClick={() =>
                onChangeSpeechRate(normalizeSpeechRate(speechRate + SPEECH_RATE_STEP))
              }
              aria-label="Increase voice speed"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-slate-100 text-slate-800 flex items-center justify-center shrink-0 transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 tabular-nums px-1">
            <span>0.5× Slower</span>
            <span>1.0× Normal</span>
            <span>3.0× Faster</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <div>
            <p className="text-base font-bold text-slate-900">
              Read Answers Aloud Automatically
            </p>
            <p className="text-sm text-slate-600">
              Speaks VaaniSetu answers right after you ask
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSpeak}
            onClick={onToggleAutoSpeak}
            className={`min-h-[44px] px-4 rounded-xl font-bold text-sm whitespace-nowrap transition-colors ${
              autoSpeak
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {autoSpeak ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Supported Languages */}
      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900 px-1">
          Choose Your Preferred Language
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <div
                key={lang.code}
                className={`p-4 rounded-3xl border transition-colors ${
                  active
                    ? 'bg-teal-50 border-teal-600'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectLanguage(lang.code)}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-base font-bold text-slate-900">
                        {lang.nativeName}
                      </p>
                      {active && <Check className="w-5 h-5 text-teal-700 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{lang.name}</p>
                    <p className="text-sm text-slate-700 mt-2">“{lang.samplePrompt}”</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => speakText(lang.samplePrompt, lang.code, speechRate)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-teal-800 flex items-center justify-center shrink-0"
                    aria-label={`Hear sample in ${lang.name}`}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dashboard Layout */}
      {onRequestResetDashboardLayout && (
        <div className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Dashboard Layout
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {isCustomDashboardOrder
                  ? 'Restore all homepage cards back to their original default arrangement.'
                  : 'Homepage cards are currently in their default arrangement.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequestResetDashboardLayout}
            data-testid="settings-reset-dashboard-layout"
            className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Dashboard Layout</span>
          </button>
        </div>
      )}
    </div>
  );
};
