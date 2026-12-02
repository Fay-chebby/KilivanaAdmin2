import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE } from '../../../../core/config/api.config';
import { ApiResponse } from '../../../logistics/models/delivery.model';
import {
  AdminWalletOverview,
  JournalEntry,
  Page,
  ReconciliationSummary,
  WalletApiError,
} from '../models/wallet.model';
import {
  PendingSettlement,
  Withdrawal,
  WithdrawalPage,
  WalletSettingsRequest,
  WithdrawalActionRequest,
} from '../models/wallet-models';
import { FinancialAccount } from '../models/finance-account.model';
import { SellerWallet } from '../models/seller-wallet.model';
import { DateRange, WalletFilter } from '../models/Wallet filter.model';
import { WalletTransaction } from '../models/wallet-transaction.model';

export const WALLET_ENDPOINTS = {
  overview: `${API_BASE}/admin/finance/dashboard`,
  accounts: `${API_BASE}/admin/finance/ledger/accounts`,
  account: (id: string) => `${API_BASE}/admin/finance/ledger/accounts/${encodeURIComponent(id)}`,
  walletTransactions: (sellerId: string) =>
    `${API_BASE}/admin/finance/wallets/${encodeURIComponent(sellerId)}/transactions`,
  ledgerEntries: `${API_BASE}/admin/finance/ledger/entries`,
  ledgerEntry: (id: string) =>
    `${API_BASE}/admin/finance/ledger/entries/${encodeURIComponent(id)}`,
  sellers: `${API_BASE}/admin/finance/wallets`,
  seller: (id: string) => `${API_BASE}/admin/finance/wallets/${encodeURIComponent(id)}`,
  reconciliation: `${API_BASE}/admin/finance/reconciliation/summary`,
  runReconciliation: `${API_BASE}/admin/finance/reconciliation/run`,
  settlements: `${API_BASE}/admin/finance/settlements`,
  settlement: (id: string) => `${API_BASE}/admin/finance/settlements/${encodeURIComponent(id)}`,
  settlementByLogisticsJob: (logisticsJobId: string) =>
    `${API_BASE}/admin/finance/settlements/logistics-job/${encodeURIComponent(logisticsJobId)}`,
  processSettlement: (id: string) =>
    `${API_BASE}/admin/finance/settlements/${encodeURIComponent(id)}/process`,
  adminWithdrawals: `${API_BASE}/admin/finance/payouts`,
  adminWithdrawal: (id: string) => `${API_BASE}/admin/finance/payouts/${encodeURIComponent(id)}`,
  approveWithdrawal: (id: string) =>
    `${API_BASE}/admin/finance/payouts/${encodeURIComponent(id)}/approve`,
  processWithdrawal: (id: string) =>
    `${API_BASE}/admin/finance/payouts/${encodeURIComponent(id)}/initiate`,
} as const;

interface BackendLedgerAccount {
  id: number | string;
  accountType: string;
  name: string;
  balance: number;
  active: boolean;
  description?: string | null;
  updatedAt?: string | null;
}

interface BackendSellerWallet {
  id: number | string;
  uuid?: string;
  sellerId: number | string;
  sellerName: string;
  sellerPhone?: string | null;
  sellerType: string;
  pendingBalance: number;
  availableBalance: number;
  processingBalance: number;
  totalPaid: number;
  totalEarned: number;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

interface BackendWalletTransaction {
  id: number | string;
  uuid?: string;
  sellerId: number | string;
  transactionType: string;
  amount: number;
  status: string;
  reference: string;
  description?: string | null;
  createdAt: string;
}

interface BackendJournalLine {
  id: number | string;
  accountId?: number | null;
  accountType?: string | null;
  sellerId?: number | null;
  debitAmount: number;
  creditAmount: number;
  description?: string | null;
}

interface BackendJournalEntry extends Omit<JournalEntry, 'lines'> {
  lines: BackendJournalLine[];
}

interface BackendSettlement {
  id: number | string;
  settlementReference: string;
  logisticsJobId?: number | null;
  orderId?: number | null;
  sellerId?: number | null;
  status: string;
  grossAmount: number;
  sellerNetEarnings?: number | null;
  createdAt: string;
  settlementDate?: string | null;
}

interface BackendPayout {
  id: number | string;
  sellerId: number | string;
  amount: number;
  payoutMethod: string;
  destinationSnapshot?: string | null;
  status: string;
  reference: string;
  rejectionReason?: string | null;
  providerResultDesc?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AdminWalletService {
  private http = inject(HttpClient);

  overview(_range: DateRange | null) {
    return this.get<AdminWalletOverview>(WALLET_ENDPOINTS.overview);
  }
  accounts() {
    return this.get<BackendLedgerAccount[]>(WALLET_ENDPOINTS.accounts).then((accounts) =>
      accounts.map(mapAccount),
    );
  }
  account(id: string) {
    return this.get<BackendLedgerAccount>(WALLET_ENDPOINTS.account(id)).then(mapAccount);
  }
  transactions(f: Partial<WalletFilter>) {
    if (f.sellerId) {
      return this.get<BackendWalletTransaction[]>(
        WALLET_ENDPOINTS.walletTransactions(f.sellerId),
        pageableParams(f),
      ).then((items) =>
        toPage(filterTransactions(items.map(mapWalletTransaction), f), f.page, f.size),
      );
    }

    return this.get<Page<BackendJournalEntry>>(
      WALLET_ENDPOINTS.ledgerEntries,
      ledgerParams(f),
    ).then((page) => mapPage(page, mapJournalTransaction));
  }
  transaction(id: string) {
    return this.get<BackendJournalEntry>(WALLET_ENDPOINTS.ledgerEntry(id)).then(
      mapJournalTransaction,
    );
  }
  ledger(f: Partial<WalletFilter>) {
    return this.get<Page<BackendJournalEntry>>(
      WALLET_ENDPOINTS.ledgerEntries,
      ledgerParams(f),
    );
  }
  sellerWallets(f: Partial<WalletFilter>, sellerType = '') {
    return this.get<BackendSellerWallet[]>(WALLET_ENDPOINTS.sellers).then((wallets) => {
      const query = f.q?.trim().toLowerCase();
      const filtered = wallets
        .map(mapSellerWallet)
        .filter((wallet) => !sellerType || wallet.sellerType.toUpperCase() === sellerType.toUpperCase())
        .filter(
          (wallet) =>
            !query ||
            `${wallet.sellerName} ${wallet.phone ?? ''} ${wallet.sellerId}`
              .toLowerCase()
              .includes(query),
        )
        .filter((wallet) => !f.status || wallet.status.toUpperCase() === f.status.toUpperCase());
      const sort = f.sort === 'sellerName' || f.sort === 'totalEarned' ? f.sort : 'availableBalance';
      const direction = f.dir === 'asc' ? 1 : -1;
      filtered.sort((a, b) => compareWallets(a, b, sort) * direction);
      return toPage(filtered, f.page, f.size);
    });
  }
  sellerWallet(id: string) {
    return this.get<BackendSellerWallet>(WALLET_ENDPOINTS.seller(id)).then(mapSellerWallet);
  }
  reconciliation(range: DateRange | null) {
    if (!range) throw new WalletApiError('Select a valid date range for reconciliation.');
    return this.get<ReconciliationSummary>(
      WALLET_ENDPOINTS.reconciliation,
      localDateTimeRange(range),
    );
  }
  runReconciliation(range: DateRange) {
    return this.post<Record<string, unknown>>(
      WALLET_ENDPOINTS.runReconciliation,
      null,
      localDateTimeRange(range),
    );
  }

  settlements(f: Partial<WalletFilter>) {
    return this.get<BackendSettlement[]>(WALLET_ENDPOINTS.settlements, settlementParams(f)).then(
      (items) => {
        const query = f.q?.trim().toLowerCase();
        const settlements = items
          .map(mapSettlement)
          .filter((item) => inDateRange(item.createdAt, f.from, f.to))
          .filter(
            (item) =>
              !query ||
              `${item.settlementReference} ${item.logisticsJobId ?? ''} ${item.sellerId ?? ''}`
                .toLowerCase()
                .includes(query),
          )
          .filter((item) => !f.status || sameValue(item.status, f.status));
        return toPage(settlements, f.page, f.size);
      },
    );
  }

  settlement(id: string) {
    return this.get<BackendSettlement>(WALLET_ENDPOINTS.settlement(id)).then(mapSettlement);
  }

  settlementByLogisticsJob(logisticsJobId: string) {
    return this.get<BackendSettlement>(
      WALLET_ENDPOINTS.settlementByLogisticsJob(logisticsJobId),
    ).then(mapSettlement);
  }

  processSettlement(id: string) {
    return this.post<BackendSettlement>(WALLET_ENDPOINTS.processSettlement(id), null).then(
      mapSettlement,
    );
  }

  farmerWallets(f: Partial<WalletFilter>) {
    return this.sellerWallets(f, 'FARMER');
  }

  supplierWallets(f: Partial<WalletFilter>) {
    return this.sellerWallets(f, 'SUPPLIER');
  }

  transportWallets(f: Partial<WalletFilter>) {
    void f;
    return Promise.reject<Page<SellerWallet>>(
      new WalletApiError('The finance API does not expose a transport wallet endpoint.'),
    );
  }

  adminWithdrawals(f: Partial<WalletFilter>): Promise<WithdrawalPage> {
    return this.get<BackendPayout[]>(WALLET_ENDPOINTS.adminWithdrawals, payoutParams(f)).then(
      (items) => {
        const query = f.q?.trim().toLowerCase();
        const payouts = items
          .map(mapPayout)
          .filter(
            (item) =>
              !query ||
              `${item.reference} ${item.phone ?? ''} ${item.method}`.toLowerCase().includes(query),
          )
          .filter((item) => !f.status || sameValue(item.status, f.status));
        const inRange = payouts.filter((item) =>
          inDateRange(item.requestedAt, f.from, f.to),
        );
        return toPage(inRange, f.page, f.size);
      },
    );
  }

  adminWithdrawal(id: string) {
    return this.get<BackendPayout>(WALLET_ENDPOINTS.adminWithdrawal(id)).then(mapPayout);
  }

  approveWithdrawal(id: string, _payload: WithdrawalActionRequest) {
    return this.post<BackendPayout>(WALLET_ENDPOINTS.approveWithdrawal(id), { approve: true }).then(
      mapPayout,
    );
  }

  rejectWithdrawal(id: string, payload: WithdrawalActionRequest) {
    return this.post<BackendPayout>(
      WALLET_ENDPOINTS.approveWithdrawal(id),
      { approve: false, rejectionReason: payload.notes },
    ).then(mapPayout);
  }

  processWithdrawal(id: string, _payload: WithdrawalActionRequest) {
    return this.post<BackendPayout>(WALLET_ENDPOINTS.processWithdrawal(id), null).then(mapPayout);
  }

  walletSettings() {
    return Promise.reject<never>(
      new WalletApiError('The finance API does not expose a wallet settings endpoint.'),
    );
  }

  saveWalletSettings(_payload: WalletSettingsRequest) {
    return Promise.reject<never>(
      new WalletApiError('The finance API does not expose a wallet settings endpoint.'),
    );
  }

  exportCsv(_kind: 'transactions' | 'ledger', _f: Partial<WalletFilter>): Promise<void> {
    return Promise.reject(
      new WalletApiError('The finance API does not expose a wallet export endpoint.'),
    );
  }

  private async post<T>(
    url: string,
    body: unknown,
    params: Record<string, string | number> = {},
  ): Promise<T> {
    try {
      return await this.unwrap(this.http.post<ApiResponse<T>>(url, body, { params }));
    } catch (e) {
      throw this.toError(e);
    }
  }

  private async get<T>(url: string, params: Record<string, string | number> = {}): Promise<T> {
    try {
      return await this.unwrap(this.http.get<ApiResponse<T>>(url, { params }));
    } catch (e) {
      throw this.toError(e);
    }
  }

  private async unwrap<T>(req: Observable<ApiResponse<T>>): Promise<T> {
    const res = await firstValueFrom(req);
    if (!res.success)
      throw new WalletApiError(res.error?.details || res.message || 'Request failed');
    return res.data;
  }

  private toError(e: unknown): WalletApiError {
    if (e instanceof WalletApiError) return e;
    if (e instanceof HttpErrorResponse) {
      const body = e.error as Partial<ApiResponse<unknown>> | null;
      if (e.status === 0)
        return new WalletApiError('Cannot reach the server. Check that the backend is running.');
      if (e.status === 401) return new WalletApiError('Your session expired. Sign in again.');
      if (e.status === 403)
        return new WalletApiError('You do not have permission to view financial data.');
      if (e.status === 404) {
        return new WalletApiError(
          body?.message || body?.error?.details || 'Wallet resource not found.',
        );
      }
      if ([405, 501].includes(e.status)) {
        return new WalletApiError('The wallet service is not available on the backend yet.', true);
      }
      return new WalletApiError(
        body?.error?.details || body?.message || `Request failed (${e.status}).`,
      );
    }
    return new WalletApiError(e instanceof Error ? e.message : 'Something went wrong.');
  }
}

function mapSellerWallet(wallet: BackendSellerWallet): SellerWallet {
  return {
    sellerId: String(wallet.sellerId),
    sellerName: wallet.sellerName ?? '',
    sellerType: wallet.sellerType,
    phone: wallet.sellerPhone,
    availableBalance: wallet.availableBalance,
    pendingBalance: wallet.pendingBalance,
    processingBalance: wallet.processingBalance,
    totalEarned: wallet.totalEarned,
    totalPaidOut: wallet.totalPaid,
    status: wallet.status,
    lastUpdated: wallet.updatedAt ?? wallet.createdAt,
  };
}

function compareWallets(
  a: SellerWallet,
  b: SellerWallet,
  sort: 'sellerName' | 'totalEarned' | 'availableBalance',
): number {
  if (sort === 'sellerName') return a.sellerName.localeCompare(b.sellerName);
  return a[sort] - b[sort];
}

function toPage<T>(items: T[], page = 0, size = 20): Page<T> {
  const safePage = Math.max(0, page);
  const safeSize = Math.max(1, size);
  const start = safePage * safeSize;
  return {
    content: items.slice(start, start + safeSize),
    totalElements: items.length,
    totalPages: Math.ceil(items.length / safeSize),
    number: safePage,
    size: safeSize,
  };
}

function mapPage<T, U>(page: Page<T>, map: (item: T) => U): Page<U> {
  return { ...page, content: page.content.map(map) };
}

function mapAccount(account: BackendLedgerAccount): FinancialAccount {
  return {
    id: String(account.id),
    accountCode: account.accountType,
    accountName: account.name,
    accountType: account.accountType,
    balance: account.balance,
    status: account.active ? 'ACTIVE' : 'INACTIVE',
    description: account.description ?? undefined,
    lastUpdated: account.updatedAt ?? undefined,
  };
}

function mapWalletTransaction(transaction: BackendWalletTransaction): WalletTransaction {
  return {
    id: String(transaction.id),
    reference: transaction.reference,
    transactionType: transaction.transactionType,
    amount: transaction.amount,
    status: transaction.status,
    sellerId: String(transaction.sellerId),
    description: transaction.description,
    createdAt: transaction.createdAt,
  };
}

function mapJournalTransaction(entry: BackendJournalEntry): WalletTransaction {
  return {
    id: String(entry.id),
    reference: entry.reference,
    transactionType: entry.sourceType ?? 'LEDGER_ENTRY',
    amount: entry.lines.reduce((total, line) => total + line.debitAmount, 0),
    status: entry.posted ? 'POSTED' : 'DRAFT',
    description: entry.description,
    createdAt: entry.entryDate,
  };
}

function mapSettlement(settlement: BackendSettlement): PendingSettlement {
  return {
    id: String(settlement.id),
    settlementReference: settlement.settlementReference,
    orderId: settlement.orderId == null ? null : String(settlement.orderId),
    logisticsJobId:
      settlement.logisticsJobId == null ? null : String(settlement.logisticsJobId),
    sellerId: settlement.sellerId == null ? undefined : String(settlement.sellerId),
    amount: settlement.sellerNetEarnings ?? undefined,
    status: settlement.status,
    settlementDate: settlement.settlementDate,
    createdAt: settlement.createdAt,
  };
}

function mapPayout(payout: BackendPayout): Withdrawal {
  return {
    id: String(payout.id),
    reference: payout.reference,
    amount: payout.amount,
    method: payout.payoutMethod,
    phone: payout.destinationSnapshot,
    status: payout.status,
    requestedAt: payout.createdAt,
    processedAt: payout.updatedAt,
    completedAt: payout.paidAt,
    failureReason: payout.rejectionReason || payout.providerResultDesc,
    adminNotes: payout.notes,
    metadata: { sellerId: String(payout.sellerId) },
  };
}

function ledgerParams(f: Partial<WalletFilter>): Record<string, string | number> {
  return {
    ...pageableParams(f),
    ...(f.type ? { sourceType: f.type } : {}),
    ...dateFilters(f),
  };
}

function pageableParams(f: Partial<WalletFilter>): Record<string, string | number> {
  return {
    ...(f.page == null ? {} : { page: f.page }),
    ...(f.size == null ? {} : { size: f.size }),
    ...(f.sort ? { sort: `${f.sort},${f.dir ?? 'desc'}` } : {}),
  };
}

function settlementParams(f: Partial<WalletFilter>): Record<string, string | number> {
  return {
    ...(f.status ? { status: f.status } : {}),
    ...(f.sellerId ? { sellerId: f.sellerId } : {}),
    ...dateFilters(f),
  };
}

function payoutParams(f: Partial<WalletFilter>): Record<string, string | number> {
  return f.status ? { status: f.status } : {};
}

function dateFilters(f: Partial<WalletFilter>): Record<string, string> {
  return {
    ...(f.from ? { from: `${f.from}T00:00:00` } : {}),
    ...(f.to ? { to: `${f.to}T23:59:59` } : {}),
  };
}

function localDateTimeRange(range: DateRange): Record<string, string> {
  return {
    from: `${range.from}T00:00:00`,
    to: `${range.to}T23:59:59`,
  };
}

function filterTransactions(
  transactions: WalletTransaction[],
  f: Partial<WalletFilter>,
): WalletTransaction[] {
  const query = f.q?.trim().toLowerCase();
  return transactions
    .filter(
      (transaction) =>
        !query ||
        `${transaction.reference} ${transaction.transactionType} ${transaction.description ?? ''}`
          .toLowerCase()
          .includes(query),
    )
    .filter((transaction) => !f.status || sameValue(transaction.status, f.status))
    .filter((transaction) => !f.type || sameValue(transaction.transactionType, f.type))
    .filter((transaction) => inDateRange(transaction.createdAt, f.from, f.to));
}

function sameValue(actual: string, expected: string): boolean {
  return actual.toUpperCase() === expected.toUpperCase();
}

function inDateRange(value: string, from?: string, to?: string): boolean {
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}
