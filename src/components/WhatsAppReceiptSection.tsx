import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff, MessageCircle, Send } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { TransactionRecord } from '../types/erp';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppUrl,
  normalizeIndonesianPhone,
} from '../utils/whatsapp';

interface WhatsAppReceiptSectionProps {
  trx: TransactionRecord;
}

export const WhatsAppReceiptSection: React.FC<WhatsAppReceiptSectionProps> = ({ trx }) => {
  const { state, showToast } = useErp();

  const memberPhone = useMemo(() => {
    if (!trx.customerId) return '';
    const found = state.customers.find((c) => c.id === trx.customerId);
    return found?.phone || '';
  }, [trx.customerId, state.customers]);

  const outletInfo = useMemo(() => {
    return state.outlets.find((o) => o.nama === trx.outlet) || state.outlets[0];
  }, [state.outlets, trx.outlet]);

  const [phoneInput, setPhoneInput] = useState(memberPhone);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setPhoneInput(memberPhone);
    setCopied(false);
    setShowPreview(false);
  }, [trx.noFaktur, memberPhone]);

  const receiptText = useMemo(
    () => buildWhatsAppReceiptText(trx, outletInfo),
    [trx, outletInfo]
  );

  const normalizedPhone = useMemo(() => normalizeIndonesianPhone(phoneInput), [phoneInput]);
  const waUrl = useMemo(() => buildWhatsAppUrl(phoneInput, receiptText), [phoneInput, receiptText]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      showToast('Struk Disalin', 'Teks struk WhatsApp siap ditempel ke chat pelanggan.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Gagal Menyalin', 'Silakan klik pratinjau untuk menyalin teks secara manual.', 'warning');
    }
  };

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-950">
          <MessageCircle className="w-4 h-4 text-emerald-600" />
          Kirim Struk via WhatsApp
        </span>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
        >
          {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showPreview ? 'Tutup Teks' : 'Pratinjau'}
        </button>
      </div>

      <div>
        <input
          type="tel"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
          placeholder="No. WhatsApp pelanggan (cth: 081234567890)"
          className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg font-mono-code text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-600"
        />
        <p className="mt-1 text-[11px] text-emerald-900/75">
          {normalizedPhone.length >= 9
            ? `Tujuan langsung: +${normalizedPhone}`
            : 'Kosongkan nomor jika ingin memilih kontak langsung di WhatsApp.'}
        </p>
      </div>

      {showPreview && (
        <pre className="max-h-40 overflow-auto rounded-lg border border-emerald-200 bg-white p-2.5 font-mono-code text-[10px] leading-relaxed text-slate-700 whitespace-pre-wrap">
          {receiptText}
        </pre>
      )}

      <div className="flex items-center gap-2">
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            showToast(
              'Membuka WhatsApp',
              normalizedPhone.length >= 9
                ? `Struk ${trx.noFaktur} diarahkan ke +${normalizedPhone}.`
                : `Struk ${trx.noFaktur} siap dipilih kontaknya di WhatsApp.`,
              'success'
            )
          }
          className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Kirim WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={() => void handleCopyText()}
          className="py-2 px-3 bg-white hover:bg-emerald-100/70 text-emerald-900 border border-emerald-300 font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>
    </div>
  );
};
