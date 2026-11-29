export type UserRole =
  | 'Kasir (Maker)'
  | 'Supervisor (Checker)'
  | 'Manajer (Approver)'
  | 'Super Admin';

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  nama: string;
  role: UserRole;
  pin: string | null;
}

export interface Outlet {
  id: string;
  nama: string;
  alamat: string;
  telepon: string;
  status: 'Aktif' | 'Non-Aktif';
}

export type CoaType = 'Aset' | 'Liabilitas' | 'Ekuitas' | 'Pendapatan' | 'HPP' | 'Beban';
export type NormalBalance = 'Debit' | 'Kredit';

export interface CoaAccount {
  kode: string;
  nama: string;
  tipe: CoaType;
  normal: NormalBalance;
}

export interface LedgerAccount extends CoaAccount {
  debit: number;
  kredit: number;
  saldo: number;
}

export interface Product {
  sku: string;
  barcode: string;
  nama: string;
  kategori: string;
  satuanBeli: string;
  konversi: number;
  satuanJual: string;
  hpp: number;
  hargaJual: number;
  statusPpn: 'BKP' | 'Non-BKP';
  stok: number;
  minStok: number;
}

export interface CustomerMember {
  id: string;
  nama: string;
  phone: string;
  tier: 'Silver Member' | 'Gold Member';
  points: number;
}

export interface LoyaltyConfig {
  earnStepAmount: number;
  redeemPointValue: number;
  minRedeemPoints: number;
}

export interface Vendor {
  id: string;
  nama: string;
  kontak: string;
  kategori: string;
  terminDefault: number;
  alamat: string;
}

export interface PurchaseOrderItem {
  sku: string;
  nama: string;
  satuanBeli: string;
  qtyBeli: number;
  konversi: number;
  satuanJual: string;
  qtyEceran: number;
  hargaBeli: number;
  subtotal: number;
  hppSebelum?: number;
  hppSesudah?: number;
}

export interface VendorPaymentRecord {
  tanggal: string;
  noRef: string;
  nominal: number;
  sumberDana: string;
  petugas: string;
}

export interface VendorPayable {
  id: string;
  vendorId?: string;
  vendor: string;
  tanggalBeli: string;
  jatuhTempo: string;
  totalTagihan: number;
  terbayar: number;
  status: 'Belum Lunas' | 'Dibayar Sebagian' | 'Jatuh Tempo' | 'Lunas';
  outlet?: string;
  dibuatOleh?: string;
  metodeBayar?: 'Kredit (Tempo)' | 'Tunai (Kas Toko)';
  items?: PurchaseOrderItem[];
  payments?: VendorPaymentRecord[];
}

export interface Instansi {
  id: string;
  nama: string;
  pic: string;
}

export interface InstansiEmployee {
  id: string;
  instansiId: string;
  nip: string;
  nama: string;
  monthlyLimit: number;
}

export interface CorporateReceivable {
  id: string;
  noFaktur: string;
  tanggal: string;
  period: string;
  instansiId: string;
  empId: string;
  empNip: string;
  empName: string;
  itemsSummary: string;
  amount: number;
  status: 'Belum Lunas' | 'Lunas' | 'Void';
  settledInfo?: string;
}

export type PaymentMethod = 'TUNAI' | 'QRIS' | 'EDC' | 'EWALLET' | 'PIUTANG_INSTANSI';

export interface CartItem {
  sku: string;
  nama: string;
  harga: number;
  hpp: number;
  isBkp: boolean;
  qty: number;
}

export interface ParkedCart {
  id: string;
  label: string;
  savedAt: string;
  customerId: string;
  items: CartItem[];
}

export interface TransactionRecord {
  noFaktur: string;
  tanggal: string;
  outlet: string;
  kasir: string;
  metodeBayar: PaymentMethod;
  customerId?: string;
  customerName?: string;
  subtotal: number;
  diskon: number;
  voucherCode?: string | null;
  voucherDiscount?: number;
  pointsRedeemed?: number;
  pointDiscount?: number;
  pointsEarned?: number;
  pointsBalanceAfter?: number;
  ppn: number;
  adminFee: number;
  grandTotal: number;
  paidAmount?: number;
  changeAmount?: number;
  status: 'Completed' | 'Void';
  approvedBy: string;
  items: CartItem[];
}

export interface ShiftClosingRecord {
  waktu: string;
  outlet: string;
  kasir: string;
  saldoSistem: number;
  fisikLaci: number;
  selisih: number;
  checker: string;
}

export interface MonthlySoLine {
  sku: string;
  nama: string;
  kategori: string;
  statusPpn: 'BKP' | 'Non-BKP';
  hpp: number;
  systemQty: number;
  physicalQty: number;
  damagedQty: number;
}

export interface MonthlySoSession {
  id: string;
  period: string;
  outlet: string;
  status: 'Draft' | 'Submitted (Menunggu Checker)' | 'Verified (Menunggu Approver)' | 'Approved';
  maker: string;
  checker: string;
  approver: string;
  lines: MonthlySoLine[];
}

export interface BankMutation {
  id: string;
  tanggal: string;
  keterangan: string;
  amount: number;
  status: 'Matched' | 'Unmatched';
  matchedJournalId: string | null;
}

export interface JournalEntry {
  id: string;
  tanggal: string;
  noRef: string;
  kodeAkun: string;
  namaAkun: string;
  keterangan: string;
  debit: number;
  kredit: number;
}

export interface VoucherItem {
  code: string;
  batchId: string;
  title: string;
  value: number;
  minSpend: number;
  expiry: string;
  status: 'Aktif' | 'Terpakai';
  usedInInvoice: string | null;
}

export interface AuditLog {
  waktu: string;
  pelaku: string;
  aksi: string;
  otorisasi: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error';
}

export type ActiveTab =
  | 'dashboard'
  | 'pos'
  | 'transactions'
  | 'shift'
  | 'vouchers'
  | 'inventory'
  | 'monthly-so'
  | 'accounting'
  | 'ap-ar'
  | 'audit';

export type PrintPayload =
  | { type: 'RECEIPT'; trx: TransactionRecord }
  | { type: 'BA_SO'; session: MonthlySoSession; outlet: string }
  | {
      type: 'CORP_BILL';
      instansi: Instansi;
      period: string;
      rows: CorporateReceivable[];
      employees: InstansiEmployee[];
      preparedBy: string;
    }
  | {
      type: 'TRX_MONTHLY';
      period: string;
      outlet: string;
      rows: TransactionRecord[];
    }
  | {
      type: 'VOUCHER_A3';
      vouchers: VoucherItem[];
      logoUrl: string | null;
    }
  | {
      type: 'ACCOUNTING_REPORT';
      subTab: 'jurnal' | 'neraca' | 'labarugi' | 'balancesheet' | 'cashflow';
      periodLabel: string;
      outlet: string;
    };

export interface ErpPersistedState {
  coaList: CoaAccount[];
  users: UserAccount[];
  outlets: Outlet[];
  currentOutlet: string;
  isOnline: boolean;
  invoiceCounter: number;
  voucherLogoUrl: string | null;
  voucherLogoName: string;
  gasWebhookUrl: string;
  serviceFeeEnabled: boolean;
  loyaltyConfig: LoyaltyConfig;
  vouchers: VoucherItem[];
  customers: CustomerMember[];
  products: Product[];
  vendors: Vendor[];
  vendorPayables: VendorPayable[];
  instansiList: Instansi[];
  instansiEmployees: InstansiEmployee[];
  corporateReceivables: CorporateReceivable[];
  transactions: TransactionRecord[];
  offlineQueue: TransactionRecord[];
  parkedCarts: ParkedCart[];
  shiftHistory: ShiftClosingRecord[];
  monthlySoSessions: MonthlySoSession[];
  activeMonthlySoId: string | null;
  bankMutations: BankMutation[];
  journals: JournalEntry[];
  auditLogs: AuditLog[];
}
