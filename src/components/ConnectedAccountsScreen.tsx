import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Mail,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Unplug,
  UserCheck,
} from 'lucide-react';
import type {
  AuthConfigStatus,
  ConnectedGmailAccount,
  GmailConnectionMode,
  MobileOtpSendResult,
  SmsConnectionMode,
  VaaniSessionInfo,
  VerifiedMobileInfo,
} from '../types/vaani';

interface ConnectedAccountsScreenProps {
  sessionInfo: VaaniSessionInfo | null;
  authConfig: AuthConfigStatus | null;
  rememberMe: boolean;
  signingInWithGoogle: boolean;
  signingOut: boolean;
  authError: string | null;
  gmailMode: GmailConnectionMode;
  gmailAccounts: ConnectedGmailAccount[];
  addingGmailAccount: boolean;
  addGmailError: string | null;
  smsMode: SmsConnectionMode;
  mobileVerification: VerifiedMobileInfo | null;
  onToggleRememberMe: (next: boolean) => void;
  onSignInWithGoogle: () => void;
  onSignOut: () => void;
  onConnectNewGmail: () => void;
  onRefreshGmailAccount: (accountId: string) => void;
  onRefreshAllGmailAccounts: () => void;
  onReconnectGmailAccount: (accountId: string) => void;
  onDisconnectGmailAccount: (accountId: string) => void;
  onSimulateGmailDemo: () => void;
  onDisconnectDemoGmail: () => void;
  onToggleSmsDemo: () => void;
  onSendMobileOtp: (countryCode: string, phoneNumber: string) => Promise<MobileOtpSendResult>;
  onVerifyMobileOtp: (
    countryCode: string,
    phoneNumber: string,
    otp: string
  ) => Promise<VerifiedMobileInfo>;
  onDisconnectMobile: () => Promise<void>;
}

const COUNTRY_CODES = [
  { code: '+91', label: '+91 (India)' },
  { code: '+1', label: '+1 (US / Canada)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+61', label: '+61 (Australia)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+65', label: '+65 (Singapore)' },
];

const GoogleMarkSvg: React.FC = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className="w-5 h-5 shrink-0"
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

function formatReadableDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ConnectedAccountsScreen: React.FC<ConnectedAccountsScreenProps> = ({
  sessionInfo,
  authConfig,
  rememberMe,
  signingInWithGoogle,
  signingOut,
  authError,
  gmailMode,
  gmailAccounts,
  addingGmailAccount,
  addGmailError,
  smsMode,
  mobileVerification,
  onToggleRememberMe,
  onSignInWithGoogle,
  onSignOut,
  onConnectNewGmail,
  onRefreshGmailAccount,
  onRefreshAllGmailAccounts,
  onReconnectGmailAccount,
  onDisconnectGmailAccount,
  onSimulateGmailDemo,
  onDisconnectDemoGmail,
  onToggleSmsDemo,
  onSendMobileOtp,
  onVerifyMobileOtp,
  onDisconnectMobile,
}) => {
  const [confirmDisconnectAccount, setConfirmDisconnectAccount] =
    useState<ConnectedGmailAccount | null>(null);
  const [confirmDisconnectMobile, setConfirmDisconnectMobile] = useState(false);

  // Mobile OTP workflow state
  const [mobileFlowOpen, setMobileFlowOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<'enter_phone' | 'enter_otp'>('enter_phone');
  const [countryCode, setCountryCode] = useState(mobileVerification?.countryCode || '+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpChallengeInfo, setOtpChallengeInfo] = useState<MobileOtpSendResult | null>(null);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [resendCooldownLeft, setResendCooldownLeft] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [disconnectingMobile, setDisconnectingMobile] = useState(false);
  const [mobileError, setMobileError] = useState<string | null>(null);

  useEffect(() => {
    if (otpSecondsLeft <= 0 && resendCooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setResendCooldownLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSecondsLeft > 0, resendCooldownLeft > 0]);

  const anyAccountRefreshing = gmailAccounts.some((a) => a.isLoading);
  const isAuthenticated = Boolean(sessionInfo?.authenticated && sessionInfo.user);

  const handleRequestOtp = async () => {
    setMobileError(null);
    setSendingOtp(true);
    try {
      const result = await onSendMobileOtp(countryCode, phoneInput);
      setOtpChallengeInfo(result);
      setOtpSecondsLeft(result.expiresInSeconds);
      setResendCooldownLeft(result.resendCooldownSeconds);
      setOtpInput('');
      setMobileStep('enter_otp');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send OTP.';
      setMobileError(msg);
      const cooldown = (err as { cooldownRemainingSeconds?: number })?.cooldownRemainingSeconds;
      if (typeof cooldown === 'number' && cooldown > 0) {
        setResendCooldownLeft(cooldown);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmitOtp = async () => {
    setMobileError(null);
    setVerifyingOtp(true);
    try {
      await onVerifyMobileOtp(countryCode, phoneInput, otpInput);
      setMobileFlowOpen(false);
      setMobileStep('enter_phone');
      setPhoneInput('');
      setOtpInput('');
      setOtpChallengeInfo(null);
    } catch (err) {
      setMobileError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleConfirmMobileDisconnect = async () => {
    setConfirmDisconnectMobile(false);
    setDisconnectingMobile(true);
    setMobileError(null);
    try {
      await onDisconnectMobile();
      setMobileFlowOpen(false);
      setMobileStep('enter_phone');
    } catch (err) {
      setMobileError(
        err instanceof Error ? err.message : 'Unable to disconnect verified mobile number.'
      );
    } finally {
      setDisconnectingMobile(false);
    }
  };

  useEffect(() => {
    if (!confirmDisconnectAccount && !confirmDisconnectMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmDisconnectAccount(null);
        setConfirmDisconnectMobile(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDisconnectAccount, confirmDisconnectMobile]);

  return (
    <div className="space-y-5">
      {/* Privacy Guarantee Banner */}
      <div className="p-5 rounded-3xl bg-teal-50/80 border border-teal-200 flex items-start gap-3.5">
        <ShieldCheck className="w-6 h-6 text-teal-800 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-base font-extrabold text-teal-950">
            Your Privacy & Permission Promise
          </h2>
          <p className="text-sm text-teal-900 mt-1 leading-relaxed">
            VaaniSetu uses secure backend OAuth 2.0 sessions with read-only Gmail access. It never exposes access tokens in the browser, never sends emails, and never reads OTPs or PINs from your messages.
          </p>
        </div>
      </div>

      {/* VaaniSetu Account & Persistent Login Session Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6 text-teal-800" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                VaaniSetu Account & Persistent Session
              </h3>
              {isAuthenticated && sessionInfo?.user ? (
                <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Signed in as {sessionInfo.user.displayName || sessionInfo.user.email}
                  </span>
                </p>
              ) : (
                <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5 text-slate-600">
                  <KeyRound className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Not signed in · Guest mode</span>
                </p>
              )}
            </div>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-bold text-sm inline-flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
            </button>
          )}
        </div>

        {sessionInfo?.sessionExpired && !isAuthenticated && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Your previous VaaniSetu login session expired or was signed out. Please sign in with Google again to restore your saved Gmail connections.
            </span>
          </div>
        )}

        {authError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {authConfig && !authConfig.googleOAuthConfigured && (
          <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-xs sm:text-sm text-amber-950 space-y-1.5">
            <p className="font-bold">Google OAuth 2.0 Server Setup Required</p>
            <p className="leading-relaxed">
              Add <span className="font-mono-data font-semibold">GOOGLE_OAUTH_CLIENT_ID</span> and{' '}
              <span className="font-mono-data font-semibold">GOOGLE_OAUTH_CLIENT_SECRET</span> in Settings &gt; Secrets, and add this Redirect URI in Google Cloud Console:
            </p>
            <p className="font-mono-data text-xs bg-white/80 px-3 py-2 rounded-xl border border-amber-200 break-all">
              {authConfig.redirectUri}
            </p>
          </div>
        )}

        {isAuthenticated && sessionInfo?.user ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1.5">
            <p className="font-bold text-slate-900 break-all">{sessionInfo.user.email}</p>
            <p className="text-xs sm:text-sm text-slate-600">
              {sessionInfo.session?.rememberMe
                ? `Persistent login active (${authConfig?.sessionPolicy.maxAgeDays ?? 30}-day Remember Me · ${authConfig?.sessionPolicy.idleTimeoutDays ?? 14}-day inactivity timeout). Your Gmail connections stay ready across browser restarts.`
                : 'Standard browser session active. Sign out anytime to end access on this device.'}
            </p>
            {sessionInfo.session?.expiresAtIso && (
              <p className="text-xs font-semibold text-slate-500">
                Session valid until: {formatReadableDate(sessionInfo.session.expiresAtIso)}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => onToggleRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>
                Keep me signed in for {authConfig?.sessionPolicy.maxAgeDays ?? 30} days (Remember Me)
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onSignInWithGoogle}
                disabled={signingInWithGoogle}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <GoogleMarkSvg />
                  </div>
                  <span>
                    {signingInWithGoogle ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Gmail Section (0, 1, or Multiple Connected Gmail Accounts) */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        {gmailAccounts.length === 0 ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                  <Mail className="w-6 h-6 text-sky-700" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {gmailMode === 'demo_simulated'
                      ? 'Gmail (Google Account)'
                      : 'Connect Your Gmail'}
                  </h3>
                  <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
                    {gmailMode === 'demo_simulated' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-amber-700" />
                        <span className="text-amber-800">
                          Demo Mode Simulated (Sample Emails Only)
                        </span>
                      </>
                    ) : (
                      <>
                        <Unplug className="w-4 h-4 text-slate-500" />
                        <span className="text-slate-600">Not Connected</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1.5">
              <p className="font-bold text-slate-900">What permission does Gmail ask for?</p>
              <p>
                Minimal <span className="font-semibold">Read-Only access</span> (<span className="font-mono-data text-xs">gmail.readonly</span>). VaaniSetu stores encrypted offline refresh tokens on the server so your Gmail stays connected across reloads without asking to reconnect. It cannot send, reply, or delete any email.
              </p>
            </div>

            {addGmailError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <span>{addGmailError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onConnectNewGmail}
                disabled={addingGmailAccount}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <GoogleMarkSvg />
                  </div>
                  <span>
                    {addingGmailAccount ? 'Connecting...' : '+ Connect Gmail'}
                  </span>
                </div>
              </button>

              {gmailMode === 'disconnected' ? (
                <button
                  type="button"
                  onClick={onSimulateGmailDemo}
                  className="min-h-[48px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-sm transition-colors"
                >
                  Simulate Demo Connection
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDisconnectDemoGmail}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-sm transition-colors"
                >
                  Disconnect Demo Gmail
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Connected Gmail Accounts Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                  <Mail className="w-6 h-6 text-sky-700" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {gmailAccounts.length === 1
                      ? 'Gmail (Google Account)'
                      : `Gmail Accounts (${gmailAccounts.length} connected)`}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Each Gmail account syncs independently with encrypted backend read-only tokens.
                  </p>
                </div>
              </div>

              {gmailAccounts.length > 1 && (
                <button
                  type="button"
                  onClick={onRefreshAllGmailAccounts}
                  disabled={anyAccountRefreshing}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-900 font-bold text-sm flex items-center gap-2 transition-colors"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${anyAccountRefreshing ? 'animate-spin' : ''}`}
                  />
                  <span>{anyAccountRefreshing ? 'Refreshing...' : 'Refresh All'}</span>
                </button>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1.5">
              <p className="font-bold text-slate-900">What permission does Gmail ask for?</p>
              <p>
                Minimal <span className="font-semibold">Read-Only access</span> (<span className="font-mono-data text-xs">gmail.readonly</span>). VaaniSetu automatically refreshes short-lived access tokens on the backend so you do not have to reconnect on refresh. It cannot send, reply, or delete any email.
              </p>
            </div>

            {addGmailError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                <span>{addGmailError}</span>
              </div>
            )}

            {/* Individual Connected Gmail Account Cards */}
            <div className="space-y-3">
              {gmailAccounts.map((account) => {
                const isConnected = account.status === 'connected';
                const isRevoked = account.status === 'revoked';
                const isExpired = account.status === 'session_expired';
                const needsReconnect = isRevoked || isExpired;

                return (
                  <div
                    key={account.id}
                    className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-white border border-sky-200 flex items-center justify-center shrink-0">
                          <Mail className="w-5 h-5 text-sky-700" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-900">
                            {account.displayName || 'Gmail (Google Account)'}
                          </p>
                          <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
                            {isConnected ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span className="text-emerald-800">
                                  ✓ Connected (Read-Only
                                  {account.hasRefreshToken ? ' · Auto-Refresh Active' : ''})
                                </span>
                              </>
                            ) : isRevoked ? (
                              <>
                                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                                <span className="text-rose-800">
                                  Access Revoked · Reconnect Required
                                </span>
                              </>
                            ) : isExpired ? (
                              <>
                                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                                <span className="text-amber-800">
                                  Authorization Expired · Reconnect Required
                                </span>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                                <span className="text-rose-800">Sync Error</span>
                              </>
                            )}
                          </p>
                          <p className="text-base font-bold text-slate-900 mt-1 break-all">
                            {account.email}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600 tabular-nums">
                            <span>{account.emailCount} emails loaded</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>
                                {account.lastSyncedLabel
                                  ? `Last synced: ${account.lastSyncedLabel}`
                                  : 'Not synced yet'}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {account.error && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                        <span>{account.error}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                      {needsReconnect ? (
                        <button
                          type="button"
                          onClick={() => onReconnectGmailAccount(account.id)}
                          disabled={account.isLoading}
                          className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-2 transition-colors"
                        >
                          <RefreshCw
                            className={`w-4 h-4 ${account.isLoading ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {account.isLoading ? 'Reconnecting...' : 'Reconnect'}
                          </span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onRefreshGmailAccount(account.id)}
                            disabled={account.isLoading}
                            className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-2 transition-colors"
                          >
                            <RefreshCw
                              className={`w-4 h-4 ${account.isLoading ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {account.isLoading ? 'Refreshing...' : 'Refresh Emails'}
                            </span>
                          </button>

                          {account.status === 'error' && (
                            <button
                              type="button"
                              onClick={() => onReconnectGmailAccount(account.id)}
                              disabled={account.isLoading}
                              className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-sm transition-colors"
                            >
                              Reconnect
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setConfirmDisconnectAccount(account)}
                        disabled={account.isLoading}
                        className="min-h-[44px] px-4 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 disabled:opacity-60 text-rose-800 font-bold text-sm transition-colors"
                      >
                        {gmailAccounts.length === 1 ? 'Disconnect Gmail' : 'Disconnect'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Always-available + Add Another Gmail button */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onConnectNewGmail}
                disabled={addingGmailAccount}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-white hover:bg-teal-50 border-2 border-teal-700 text-teal-900 font-extrabold text-sm inline-flex items-center gap-2.5 shadow-sm transition-colors disabled:opacity-60"
              >
                <Plus className="w-5 h-5 text-teal-700 shrink-0" />
                <GoogleMarkSvg />
                <span>
                  {addingGmailAccount ? 'Connecting Gmail...' : 'Add Another Gmail'}
                </span>
              </button>
            </div>
          </>
        )}
      </section>

      {/* Mobile Number Verification Card (Real OTP, separate from Android SMS Inbox & Login) */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <PhoneCall className="w-6 h-6 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Mobile Number Verification
              </h3>
              {mobileVerification?.verified && !mobileFlowOpen ? (
                <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>✓ Verified</span>
                </p>
              ) : (
                <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5 text-slate-600">
                  <Unplug className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Not Verified</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1.5">
          <p className="font-bold text-slate-900">Why connect a mobile number?</p>
          <p>
            Verify your personal mobile number using a one-time SMS code for account recovery and personal alerts. This does not sign you in or read your phone’s SMS inbox.
          </p>
        </div>

        {authConfig && !authConfig.smsOtpConfigured && (
          <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Real SMS delivery requires server credentials (<span className="font-mono-data font-semibold">TWILIO_ACCOUNT_SID</span>, <span className="font-mono-data font-semibold">TWILIO_AUTH_TOKEN</span>, and <span className="font-mono-data font-semibold">TWILIO_VERIFY_SERVICE_SID</span> or <span className="font-mono-data font-semibold">TWILIO_FROM_NUMBER</span> / <span className="font-mono-data font-semibold">MSG91_AUTH_KEY</span>) in Settings &gt; Secrets.
            </span>
          </div>
        )}

        {mobileError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-900 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <span>{mobileError}</span>
          </div>
        )}

        {mobileVerification?.verified && !mobileFlowOpen ? (
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-base font-extrabold text-slate-900 tabular-nums">
                  {mobileVerification.countryCode} {mobileVerification.nationalNumber}
                </p>
                {mobileVerification.verifiedAtIso && (
                  <p className="text-xs font-semibold text-slate-600 mt-0.5">
                    Verified on {formatReadableDate(mobileVerification.verifiedAtIso)}
                  </p>
                )}
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                ✓ Verified
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileError(null);
                  setCountryCode(mobileVerification.countryCode || '+91');
                  setPhoneInput('');
                  setOtpInput('');
                  setMobileStep('enter_phone');
                  setMobileFlowOpen(true);
                }}
                disabled={disconnectingMobile}
                className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-sm transition-colors"
              >
                Change Number
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisconnectMobile(true)}
                disabled={disconnectingMobile}
                className="min-h-[44px] px-4 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 disabled:opacity-60 text-rose-800 font-bold text-sm transition-colors"
              >
                {disconnectingMobile ? 'Disconnecting...' : 'Disconnect'}
              </button>
            </div>
          </div>
        ) : !mobileFlowOpen ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setMobileError(null);
                setMobileStep('enter_phone');
                setMobileFlowOpen(true);
              }}
              className="min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm transition-colors"
            >
              Connect Mobile Number
            </button>
          </div>
        ) : mobileStep === 'enter_phone' ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="vaani-mobile-cc"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Country Code
                </label>
                <select
                  id="vaani-mobile-cc"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-900"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="vaani-mobile-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="vaani-mobile-input"
                  type="tel"
                  inputMode="numeric"
                  placeholder={countryCode === '+91' ? '9876543210' : 'Enter mobile number'}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleRequestOtp}
                disabled={sendingOtp || !phoneInput.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-sm transition-colors"
              >
                {sendingOtp ? 'Sending OTP...' : 'Send OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileFlowOpen(false);
                  setMobileError(null);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold text-slate-900">
                Enter the 6-digit OTP sent to {otpChallengeInfo?.maskedPhone || `${countryCode} ${phoneInput}`}
              </span>
              <span className="font-semibold text-slate-600 tabular-nums">
                {otpSecondsLeft > 0
                  ? `Expires in ${Math.floor(otpSecondsLeft / 60)}:${String(otpSecondsLeft % 60).padStart(2, '0')}`
                  : 'OTP expired · Please resend'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit OTP"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                aria-label="Enter 6-digit OTP"
                className="w-44 min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-300 text-base font-bold tracking-widest text-slate-900 tabular-nums"
              />
              <button
                type="button"
                onClick={handleSubmitOtp}
                disabled={verifyingOtp || otpInput.length !== 6}
                className="min-h-[46px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-sm transition-colors"
              >
                {verifyingOtp ? 'Verifying...' : 'Verify OTP'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-sm">
              <button
                type="button"
                onClick={handleRequestOtp}
                disabled={sendingOtp || resendCooldownLeft > 0}
                className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 text-slate-800 font-semibold text-xs sm:text-sm transition-colors tabular-nums"
              >
                {resendCooldownLeft > 0
                  ? `Resend OTP in ${resendCooldownLeft}s`
                  : sendingOtp
                    ? 'Resending...'
                    : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileStep('enter_phone');
                  setMobileError(null);
                }}
                className="min-h-[40px] px-3 rounded-xl text-teal-800 hover:bg-teal-50 font-semibold text-xs sm:text-sm"
              >
                Change Number
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Android SMS Card */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6 text-amber-800" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              Android SMS Inbox
            </h3>
            <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
              {smsMode === 'demo_simulated' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span className="text-amber-800">
                    Demo Mode Simulated (Sample Indian SMS Active)
                  </span>
                </>
              ) : (
                <>
                  <Unplug className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-600">
                    Disconnected (Browser cannot access phone SMS)
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1.5">
          <p className="font-bold text-slate-900">Why is real SMS simulated here?</p>
          <p>
            For your security, web browsers cannot read your phone’s SMS messages. Real SMS reading requires installing the native <span className="font-semibold">VaaniSetu Android app</span> and granting explicit <span className="font-mono-data text-xs">READ_SMS</span> permission. In this web prototype, you can toggle simulated demo SMS alerts below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onToggleSmsDemo}
            className={`min-h-[48px] px-5 rounded-xl font-bold text-sm transition-colors ${
              smsMode === 'demo_simulated'
                ? 'border border-slate-300 hover:bg-slate-50 text-slate-800'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {smsMode === 'demo_simulated'
              ? 'Disconnect Demo SMS'
              : 'Connect Demo SMS (Simulated)'}
          </button>
        </div>
      </section>

      {/* Disconnect Gmail Confirmation Dialog */}
      {confirmDisconnectAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-gmail-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <h3
              id="disconnect-gmail-title"
              className="text-lg font-extrabold text-slate-900"
            >
              Disconnect {confirmDisconnectAccount.email}?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              VaaniSetu will revoke its stored Gmail token for{' '}
              <span className="font-bold text-slate-900">
                {confirmDisconnectAccount.email}
              </span>{' '}
              and remove its synced emails from your inbox. Your other connected Gmail accounts and login session will stay active.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisconnectAccount(null)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDisconnectAccount.id;
                  setConfirmDisconnectAccount(null);
                  onDisconnectGmailAccount(targetId);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-sm transition-colors"
              >
                Disconnect Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disconnect Mobile Confirmation Dialog */}
      {confirmDisconnectMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-mobile-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <h3
              id="disconnect-mobile-title"
              className="text-lg font-extrabold text-slate-900"
            >
              Disconnect Verified Mobile Number?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              VaaniSetu will remove your verified mobile number{' '}
              <span className="font-bold text-slate-900">
                {mobileVerification?.countryCode} {mobileVerification?.nationalNumber}
              </span>
              . You can verify a number again anytime.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisconnectMobile(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMobileDisconnect}
                className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-sm transition-colors"
              >
                Disconnect Mobile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
