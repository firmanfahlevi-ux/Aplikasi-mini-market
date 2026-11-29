import * as XLSX from 'xlsx';
import { CoaAccount, JournalEntry, LedgerAccount } from '../types/erp';

export function formatRp(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  const prefix = num < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(num).toLocaleString('id-ID');
}

export function getCurrentTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function getCurrentYearMonth(): string {
  return getTodayIsoDate().slice(0, 7);
}

export function formatPeriodLabel(period: string): string {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const [y, m] = period.split('-');
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12) return `${months[idx]} ${y}`;
  return period;
}

export function generateEan13(): string {
  const base = '899' + Math.floor(100000000 + Math.random() * 900000000).toString();
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return base + check;
}

export function computeLedgerBalances(
  coaList: CoaAccount[],
  journals: JournalEntry[]
): Record<string, LedgerAccount> {
  const map: Record<string, LedgerAccount> = {};
  coaList.forEach((c) => {
    map[c.kode] = { ...c, debit: 0, kredit: 0, saldo: 0 };
  });
  journals.forEach((j) => {
    if (!map[j.kodeAkun]) {
      map[j.kodeAkun] = {
        kode: j.kodeAkun,
        nama: j.namaAkun,
        tipe: 'Beban',
        normal: 'Debit',
        debit: 0,
        kredit: 0,
        saldo: 0,
      };
    }
    map[j.kodeAkun].debit += j.debit;
    map[j.kodeAkun].kredit += j.kredit;
  });
  Object.values(map).forEach((acc) => {
    acc.saldo = acc.normal === 'Debit' ? acc.debit - acc.kredit : acc.kredit - acc.debit;
  });
  return map;
}

export function computeApAgeDays(tanggalBeli: string): number {
  const buy = new Date(tanggalBeli);
  const now = new Date();
  if (Number.isNaN(buy.getTime())) return 0;
  return Math.max(0, Math.floor((now.getTime() - buy.getTime()) / (1000 * 60 * 60 * 24)));
}

export function buildBarcodeBars(code: string): Array<{ x: number; w: number }> {
  const bars: Array<{ x: number; w: number }> = [];
  let x = 2;
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    const w1 = (c % 2) + 1;
    const w2 = ((c >> 2) % 2) + 1;
    bars.push({ x, w: w1 });
    x += w1 + 1.5;
    bars.push({ x, w: w2 });
    x += w2 + 1.5;
  }
  return bars;
}

export function exportSheetsToExcel(
  sheets: Array<{ name: string; data: Record<string, unknown>[] }>,
  fileName: string
): void {
  const wb = XLSX.utils.book_new();
  sheets.forEach((s) => {
    const ws = XLSX.utils.json_to_sheet(s.data.length ? s.data : [{ Info: 'Tidak ada data' }]);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  });
  XLSX.writeFile(wb, fileName);
}

export function parseSpreadsheetFile(
  file: File
): Promise<Array<Record<string, unknown>>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const wb = XLSX.read(data, { type: 'array' });
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsArrayBuffer(file);
  });
}
