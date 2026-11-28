import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Unplug,
} from 'lucide-react';
import type {
  ConnectedGmailAccount,
  GmailConnectionMode,
  SmsConnectionMode,
} from '../types/vaani';

interface ConnectedAccountsScreenProps {
  gmailMode: GmailConnectionMode;
  gmailAccounts: ConnectedGmailAccount[];
  addingGmailAccount: boolean;
  addGmailError: string | null;
  smsMode: SmsConnectionMode;
  onConnectNewGmail: () => void;
  onRefreshGmailAccount: (accountId: string) => void;
  onRefreshAllGmailAccounts: () => void;
  onReconnectGmailAccount: (accountId: string) => void;
  onDisconnectGmailAccount: (accountId: string) => void;
  onSimulateGmailDemo: () => void;
  onDisconnectDemoGmail: () => void;
  onToggleSmsDemo: () => void;
}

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

export const ConnectedAccountsScreen: React.FC<ConnectedAccountsScreenProps> = ({
  gmailMode,
  gmailAccounts,
  addingGmailAccount,
  addGmailError,
  smsMode,
  onConnectNewGmail,
  onRefreshGmailAccount,
  onRefreshAllGmailAccounts,
  onReconnectGmailAccount,
  onDisconnectGmailAccount,
  onSimulateGmailDemo,
  onDisconnectDemoGmail,
  onToggleSmsDemo,
}) => {
  const [confirmDisconnectAccount, setConfirmDisconnectAccount] =
    useState<ConnectedGmailAccount | null>(null);

  const anyAccountRefreshing = gmailAccounts.some((a) => a.isLoading);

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
            VaaniSetu only reads messages that you allow. It never sends emails, never deletes messages, and never guesses account balances or OTPs.
          </p>
        </div>
      </div>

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
                Minimal <span className="font-semibold">Read-Only access</span> (`gmail.readonly`). VaaniSetu can read your bank alerts, utility bills, and hospital appointment emails from one or more Gmail accounts to explain them in your language. It cannot send, reply, or delete any email.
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
                    Each Gmail account syncs independently with read-only access.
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
                Minimal <span className="font-semibold">Read-Only access</span> (`gmail.readonly`). VaaniSetu can read your bank alerts, utility bills, and hospital appointment emails to explain them in your language. It cannot send, reply, or delete any email.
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
                const isExpired = account.status === 'session_expired';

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
                            Gmail (Google Account)
                          </p>
                          <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
                            {isConnected ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span className="text-emerald-800">
                                  ✓ Connected (Read-Only)
                                </span>
                              </>
                            ) : isExpired ? (
                              <>
                                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                                <span className="text-amber-800">
                                  Session Expired · Reconnect Required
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
                      {isExpired ? (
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

      {/* Disconnect Confirmation Dialog */}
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
              VaaniSetu will stop reading emails from{' '}
              <span className="font-bold text-slate-900">
                {confirmDisconnectAccount.email}
              </span>{' '}
              and remove its synced emails from your inbox. Your other connected Gmail accounts will stay connected.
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
    </div>
  );
};

