import React from 'react';
import { Wallet } from 'lucide-react';
import type { PaymentAppId } from '../types/vaani';

interface PaymentAppIconProps {
  appId: PaymentAppId;
  size?: 'sm' | 'md';
}

export const PaymentAppIcon: React.FC<PaymentAppIconProps> = ({ appId, size = 'md' }) => {
  const dim = size === 'sm' ? 'w-9 h-9 rounded-xl text-xs' : 'w-11 h-11 rounded-2xl text-sm';

  if (appId === 'gpay') {
    return (
      <div
        className={`${dim} bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0 font-extrabold text-sky-800`}
        aria-hidden="true"
      >
        GPay
      </div>
    );
  }

  if (appId === 'phonepe') {
    return (
      <div
        className={`${dim} bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0 font-extrabold text-indigo-800`}
        aria-hidden="true"
      >
        Pe
      </div>
    );
  }

  if (appId === 'paytm') {
    return (
      <div
        className={`${dim} bg-cyan-50 border border-cyan-200 flex items-center justify-center shrink-0 font-extrabold text-cyan-900`}
        aria-hidden="true"
      >
        Paytm
      </div>
    );
  }

  return (
    <div
      className={`${dim} bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-700`}
      aria-hidden="true"
    >
      <Wallet className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
    </div>
  );
};
