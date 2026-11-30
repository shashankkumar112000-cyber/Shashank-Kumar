import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected error occurred.';
    let displayMsg = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        displayMsg = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'} on ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    const isQuotaError =
      /Quota exceeded/i.test(displayMsg) ||
      /Free daily read units per project/i.test(displayMsg);

    return {
      hasError: true,
      errorMessage: displayMsg,
      isQuotaError,
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('VaaniSetu ErrorBoundary caught:', error, info);
  }

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {this.state.isQuotaError ? 'Daily Cloud Database Limit Reached' : 'Something went wrong'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed break-words">
            {this.state.isQuotaError
              ? 'Your free-tier Firestore daily quota has been reached and resets tomorrow. You can inspect plan limits or upgrade your Firebase project database.'
              : this.state.errorMessage}
          </p>
          {this.state.isQuotaError && (
            <a
              href={upgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-bold text-teal-700 underline"
            >
              Open Firebase Database Usage &amp; Upgrade Options
            </a>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload VaaniSetu</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
