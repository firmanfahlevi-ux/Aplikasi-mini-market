import { Outlet, TransactionRecord } from '../types/erp';
import { formatRp } from './format';

/**
 * Normalizes an Indonesian phone number into international WhatsApp digits (e.g. 628123456789).
 * Returns empty string if input has fewer than 8 digits.
 */
export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('620')) return `62${digits.slice(3)}`;
  if (digits.startsWith('8') && digits.length >= 8) return `62${digits}`;
  return digits;
}

/**
 * Formats a clean, structured Indonesian minimarket receipt for WhatsApp sharing.
 */
export function buildWhatsAppReceiptText(trx: TransactionRecord, outlet?: Outlet): string {
  const divider = '--------------------------------';
  const lines: string[] = [];

  lines.push('*RETAILPOS ERP MINIMARKET*');
  lines.push(outlet ? `${outlet.nama}` : trx.outlet);
  if (outlet?.alamat) lines.push(outlet.alamat);
  if (outlet?.telepon) lines.push(`Telp: ${outlet.telepon}`);
  lines.push(divider);

  lines.push(`No. Faktur : ${trx.noFaktur}`);
  lines.push(`Tanggal    : ${trx.tanggal}`);
  lines.push(`Kasir      : ${trx.kasir}`);
  lines.push(`Metode     : ${trx.metodeBayar}`);
  if (trx.customerName) {
    lines.push(`Member     : ${trx.customerName}`);
  }
  if (trx.status === 'Void') {
    lines.push(`Status     : *DIBATALKAN (VOID)*`);
  }
  lines.push(divider);

  trx.items.forEach((item) => {
    lines.push(`${item.nama}`);
    lines.push(`  ${item.qty} x ${formatRp(item.harga)} = ${formatRp(item.harga * item.qty)}`);
  });
  lines.push(divider);

  lines.push(`Subtotal      : ${formatRp(trx.subtotal)}`);
  if (trx.diskon > 0) {
    lines.push(`Diskon        : -${formatRp(trx.diskon)}`);
  }
  if ((trx.voucherDiscount || 0) > 0) {
    lines.push(
      `Voucher ${trx.voucherCode ? `(${trx.voucherCode})` : ''} : -${formatRp(trx.voucherDiscount || 0)}`
    );
  }
  if ((trx.pointDiscount || 0) > 0) {
    lines.push(
      `Tukar Poin (${trx.pointsRedeemed || 0}) : -${formatRp(trx.pointDiscount || 0)}`
    );
  }
  lines.push(`PPN (11% BKP) : ${formatRp(trx.ppn)}`);
  if (trx.adminFee > 0) {
    lines.push(`Biaya Layanan : ${formatRp(trx.adminFee)}`);
  }
  lines.push(divider);
  lines.push(`*TOTAL BAYAR  : ${formatRp(trx.grandTotal)}*`);

  if (trx.metodeBayar === 'TUNAI') {
    const paid = trx.paidAmount ?? trx.grandTotal;
    lines.push(`Tunai         : ${formatRp(paid)}`);
    lines.push(`Kembalian     : ${formatRp(trx.changeAmount || 0)}`);
  }

  if (trx.customerName) {
    lines.push(divider);
    lines.push(`Poin Diperoleh : +${trx.pointsEarned || 0} Poin`);
    lines.push(`Saldo Poin     : ${trx.pointsBalanceAfter ?? 0} Poin`);
  }

  lines.push(divider);
  lines.push('Terima kasih telah berbelanja di *RetailPOS Minimarket*.');
  lines.push('_Struk digital ini sah sebagai bukti pembayaran._');

  return lines.join('\n');
}

/**
 * Generates an official wa.me deep link with pre-filled receipt text.
 */
export function buildWhatsAppUrl(rawPhone: string, text: string): string {
  const normalized = normalizeIndonesianPhone(rawPhone);
  const encoded = encodeURIComponent(text);
  if (normalized.length >= 9) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
