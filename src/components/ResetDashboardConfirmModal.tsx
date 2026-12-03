import React from 'react';
import { RotateCcw, X } from 'lucide-react';

interface ResetDashboardConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ResetDashboardConfirmModal: React.FC<ResetDashboardConfirmModalProps> = ({
  isOpen,
  onCancel,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-dashboard-dialog-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <h2
                id="reset-dashboard-dialog-title"
                className="text-lg font-extrabold text-slate-900"
              >
                Reset Dashboard Layout
              </h2>
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                Are you sure you want to restore the default dashboard arrangement?
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5">
          This only restores the original order of dashboard sections. Your messages, custom sections, and settings stay intact.
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            data-testid="confirm-reset-dashboard-layout"
            className="min-h-[44px] px-4 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors"
          >
            Restore Default
          </button>
        </div>
      </div>
    </div>
  );
};
