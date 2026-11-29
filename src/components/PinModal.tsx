import React, { useEffect, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { UserAccount } from '../types/erp';

interface PinModalProps {
  open: boolean;
  title: string;
  description: string;
  minRole?: 'CHECKER' | 'APPROVER';
  showAmountInput?: boolean;
  amountLabel?: string;
  amountPlaceholder?: string;
  onClose: () => void;
  onAuthorized: (approver: UserAccount, amount?: number) => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  open,
  title,
  description,
  minRole = 'CHECKER',
  showAmountInput = false,
  amountLabel = 'Nominal Diskon Manual (Rp)',
  amountPlaceholder = 'Contoh: 5000',
  onClose,
  onAuthorized,
}) => {
  const { verifyPin, showToast } = useErp();
  const [pin, setPin] = useState('');
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (open) {
      setPin('');
      setAmount('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const approver = verifyPin(pin, minRole);
    if (!approver) {
      showToast(
        'PIN Tidak Valid',
        minRole === 'APPROVER'
          ? 'Diperlukan PIN Manajer / Approver yang valid.'
          : 'PIN otorisasi Supervisor atau Manajer salah.',
        'error'
      );
      return;
    }
    const parsedAmount = showAmountInput ? Math.max(0, Number(amount) || 0) : undefined;
    onAuthorized(approver, parsedAmount);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-sm w-full p-6 border border-slate-200 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">{title}</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {showAmountInput && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">{amountLabel}</label>
              <input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={amountPlaceholder}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono-code font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              PIN Otorisasi (4 Digit)
            </label>
            <input
              type="password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              autoFocus
              required
              className="w-full text-center tracking-[0.5em] px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-base font-mono-code font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <p className="text-[11px] text-slate-400 mt-1.5 text-center">
              PIN Supervisor: 9999 · PIN Manajer: 8888
            </p>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              Verifikasi PIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
