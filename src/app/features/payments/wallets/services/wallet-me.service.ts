import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE } from '../../../../core/config/api.config';
import { ApiResponse } from '../../../logistics/models/delivery.model';
import {
  CreateWithdrawalRequest,
  WalletApiError,
  WalletSummary,
  WalletTransaction,
  Withdrawal,
} from '../models/wallet-models';

export const WALLET_ME_ENDPOINTS = {
  summary: `${API_BASE}/wallet/me`,
  transactions: `${API_BASE}/wallet/me/transactions`,
  withdrawals: `${API_BASE}/wallet/me/withdrawals`,
  withdrawal: (id: string) => `${API_BASE}/wallet/me/withdrawals/${encodeURIComponent(id)}`,
} as const;

interface BackendWallet {
  id: number | string;
  uuid?: string;
  sellerId: number | string;
  sellerType: string;
  availableBalance: number;
  pendingBalance: number;
  processingBalance: number;
  totalEarned: number;
  totalPaid: number;
  status: string;
}

interface BackendWalletTransaction {
  id: number | string;
  uuid?: string;
  reference: string;
  transactionType: string;
  amount: number;
  status: string;
  description?: string | null;
  createdAt: string;
}

interface BackendPayout {
  id: number | string;
  uuid?: string;
  reference?: string | null;
  amount: number;
  payoutMethod: string;
  destinationSnapshot?: string | null;
  status: string;
  rejectionReason?: string | null;
  providerResultDesc?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class WalletService {
  private http = inject(HttpClient);

  summary() {
    return this.get<BackendWallet>(WALLET_ME_ENDPOINTS.summary).then(mapWallet);
  }

  async transactions(f: {
    page?: number;
    size?: number;
    q?: string;
    status?: string;
    type?: string;
    from?: string;
    to?: string;
  }) {
    const transactions = await this.get<BackendWalletTransaction[]>(WALLET_ME_ENDPOINTS.transactions);
    const query = f.q?.trim().toLowerCase();
    const filtered = transactions
      .map(mapTransaction)
      .filter((transaction) =>
        !query ||
        [transaction.reference, transaction.transactionType, transaction.description ?? '']
          .join(' ')
          .toLowerCase()
          .includes(query),
      )
      .filter((transaction) => !f.status || sameValue(transaction.status, f.status))
      .filter((transaction) => !f.type || sameValue(transaction.transactionType, f.type))
      .filter((transaction) => inDateRange(transaction.createdAt, f.from, f.to));
    return toPage(filtered, f.page, f.size);
  }

  async transaction(id: string) {
    const transactions = await this.get<BackendWalletTransaction[]>(WALLET_ME_ENDPOINTS.transactions);
    const transaction = transactions.find((item) => String(item.id) === id || item.uuid === id);
    if (!transaction) throw new WalletApiError('Wallet transaction not found.');
    return mapTransaction(transaction);
  }

  createWithdrawal(payload: CreateWithdrawalRequest) {
    return this.post<BackendPayout>(WALLET_ME_ENDPOINTS.withdrawals, payload).then(mapPayout);
  }

  async withdrawals(f: { page?: number; size?: number; status?: string; from?: string; to?: string }) {
    const payouts = await this.get<BackendPayout[]>(WALLET_ME_ENDPOINTS.withdrawals);
    const filtered = payouts
      .map(mapPayout)
      .filter((payout) => !f.status || sameValue(payout.status, f.status))
      .filter((payout) => inDateRange(payout.requestedAt, f.from, f.to));
    return toPage(filtered, f.page, f.size);
  }

  withdrawal(id: string) {
    return this.get<BackendPayout>(WALLET_ME_ENDPOINTS.withdrawal(id)).then(mapPayout);
  }

  private async get<T>(url: string, params: Record<string, string | number> = {}): Promise<T> {
    try {
      return await this.unwrap(this.http.get<ApiResponse<T>>(url, { params }));
    } catch (e) {
      throw this.toError(e);
    }
  }

  private async post<T>(url: string, body: unknown): Promise<T> {
    try {
      return await this.unwrap(this.http.post<ApiResponse<T>>(url, body));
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
        return new WalletApiError('You do not have permission to view wallet data.');
      if (e.status === 404) {
        return new WalletApiError(body?.error?.details || body?.message || 'Wallet record not found.');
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

function mapWallet(wallet: BackendWallet): WalletSummary {
  return {
    walletId: String(wallet.id),
    walletType: wallet.sellerType,
    ownerId: String(wallet.sellerId),
    availableBalance: wallet.availableBalance,
    pendingBalance: wallet.pendingBalance,
    processingBalance: wallet.processingBalance,
    lifetimeEarnings: wallet.totalEarned,
    totalWithdrawn: wallet.totalPaid,
    status: wallet.status,
  };
}

function mapTransaction(transaction: BackendWalletTransaction): WalletTransaction {
  return {
    id: String(transaction.id),
    reference: transaction.reference,
    transactionType: transaction.transactionType,
    amount: transaction.amount,
    status: transaction.status,
    description: transaction.description,
    createdAt: transaction.createdAt,
  };
}

function mapPayout(payout: BackendPayout): Withdrawal {
  return {
    id: String(payout.id),
    reference: payout.reference || String(payout.id),
    amount: payout.amount,
    method: payout.payoutMethod,
    phone: payout.destinationSnapshot,
    status: payout.status,
    requestedAt: payout.createdAt,
    processedAt: payout.updatedAt,
    completedAt: payout.paidAt,
    failureReason: payout.rejectionReason || payout.providerResultDesc,
    adminNotes: payout.notes,
  };
}

function toPage<T>(items: T[], page = 0, size = 20) {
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

function sameValue(actual: string, expected: string): boolean {
  return actual.toUpperCase() === expected.toUpperCase();
}

function inDateRange(value: string, from?: string, to?: string): boolean {
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}
