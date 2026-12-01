export type WalletType = 'FARMER' | 'SUPPLIER' | 'TRANSPORT';

export interface WalletSummary {
  walletId: string;
  walletType: WalletType | string;
  ownerId: string;
  ownerName?: string;
  ownerPhone?: string | null;
  availableBalance: number;
  pendingBalance: number;
  processingBalance?: number;
  lifetimeEarnings: number;
  totalWithdrawn: number;
  currency?: string;
  status: string;
  lastUpdated?: string | null;
  lastPayoutAt?: string | null;
  pendingSettlementAmount?: number | null;
  platformFee?: number | null;
}

export interface WalletTransaction {
  id: string;
  reference: string;
  transactionType: string;
  amount: number;
  currency?: string;
  direction?: 'CREDIT' | 'DEBIT';
  status: string;
  orderReference?: string | null;
  paymentReference?: string | null;
  providerReference?: string | null;
  sellerId?: string | null;
  sellerName?: string | null;
  accountId?: string | null;
  accountName?: string | null;
  sourceAccount?: string | null;
  destinationAccount?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  createdBy?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface WalletTransactionPage {
  content: WalletTransaction[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface PendingSettlement {
  id: string;
  settlementReference: string;
  orderId?: string | null;
  sellerId?: string;
  sellerName?: string;
  sellerType?: WalletType | string;
  amount?: number;
  currency?: string;
  status: string;
  settlementDate?: string | null;
  createdAt: string;
  shipmentId?: string | null;
}

export interface PendingSettlementPage {
  content: PendingSettlement[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface Withdrawal {
  id: string;
  reference: string;
  amount: number;
  currency?: string;
  method: string;
  phone?: string | null;
  status: string;
  requestedAt: string;
  processedAt?: string | null;
  completedAt?: string | null;
  fee?: number | null;
  netAmount?: number | null;
  failureReason?: string | null;
  adminNotes?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface WithdrawalPage {
  content: Withdrawal[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface CreateWithdrawalRequest {
  amount: number;
  payoutAccountId: number;
}

export interface WithdrawalActionRequest {
  notes?: string | null;
}

export interface AdminWalletOverview {
  totalFundsReceived: number;
  platformRevenue: number;
  sellerPayables: number;
  availablePlatformFunds: number;
  pendingPayouts: number;
  completedPayouts: number;
  pendingRefunds: number;
  paymentProcessingFees: number;
  currency: string;
  lastUpdated: string;
  farmerPayables?: number;
  supplierPayables?: number;
  transportPayables?: number;
  totalPaidOut?: number;
  refundsReversals?: number;
}

export interface AdminWalletFilter {
  q: string;
  type: string;
  status: string;
  from: string;
  to: string;
  minAmount: number | null;
  maxAmount: number | null;
  page: number;
  size: number;
  sort: string;
  dir: 'asc' | 'desc';
}

export interface WalletSettings {
  platformFeeType: 'PERCENT' | 'FLAT';
  platformFeeValue: number;
  platformFeePayer: 'BUYER' | 'SELLER' | 'PLATFORM';
  defaultTransportFee: number;
  transportFeeType: 'PERCENT' | 'FLAT';
  minTransportFee: number;
  maxTransportFee: number;
  transportFeeRecipient: 'DRIVER' | 'PLATFORM' | 'SPLIT';
  inspectionFee: number;
  payoutDelayDays: number;
  minWithdrawal: number;
  maxWithdrawal: number;
  notificationPreferences: Record<string, boolean>;
  updatedAt: string;
}

export interface WalletSettingsRequest {
  platformFeeType: 'PERCENT' | 'FLAT';
  platformFeeValue: number;
  platformFeePayer: 'BUYER' | 'SELLER' | 'PLATFORM';
  defaultTransportFee: number;
  transportFeeType: 'PERCENT' | 'FLAT';
  minTransportFee: number;
  maxTransportFee: number;
  transportFeeRecipient: 'DRIVER' | 'PLATFORM' | 'SPLIT';
  inspectionFee: number;
  payoutDelayDays: number;
  minWithdrawal: number;
  maxWithdrawal: number;
  notificationPreferences: Record<string, boolean>;
}

export interface DeliveryOTPRequest {
  shipmentId: string;
}

export interface DeliveryOTPResponse {
  shipmentId: string;
  otpRequested: boolean;
  message: string;
  requestedAt: string;
}

export interface DeliveryConfirmRequest {
  shipmentId: string;
  otp: string;
}

export interface DeliveryConfirmResponse {
  shipmentId: string;
  deliveryConfirmed: boolean;
  settlementTriggered: boolean;
  message: string;
  confirmedAt: string;
}

export interface DeliveryStatus {
  shipmentId: string;
  status: string;
  otpRequested: boolean;
  otpConfirmed: boolean;
  deliveryConfirmed: boolean;
  settlementStatus: string;
  settlementAmount?: number | null;
  settledAt?: string | null;
  buyerName?: string | null;
  driverName?: string | null;
}

export const WALLET_TYPE_LABEL: Record<string, string> = {
  FARMER: 'Farmer',
  SUPPLIER: 'Supplier',
  TRANSPORT: 'Transport',
};

export const walletTypeLabel = (t: string) =>
  (WALLET_TYPE_LABEL[String(t).toUpperCase()] ?? t) || 'Unknown';

export const WITHDRAWAL_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PAID: 'Paid',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

export const withdrawalStatusLabel = (s: string) =>
  (WITHDRAWAL_STATUS_LABEL[String(s).toUpperCase()] ?? s) || 'Unknown';

export const WITHDRAWAL_STATUS_TONE: Record<
  string,
  'amber' | 'blue' | 'green' | 'red' | 'gray' | 'purple'
> = {
  PENDING: 'amber',
  PROCESSING: 'blue',
  APPROVED: 'blue',
  REJECTED: 'red',
  PAID: 'green',
  COMPLETED: 'green',
  FAILED: 'red',
  CANCELLED: 'gray',
};

export const withdrawalStatusTone = (s: string) =>
  WITHDRAWAL_STATUS_TONE[String(s).toUpperCase()] ?? 'gray';

export const TXN_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  SUCCESSFUL: 'Successful',
  SUCCESS: 'Successful',
  COMPLETED: 'Successful',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  REVERSED: 'Reversed',
  REFUNDED: 'Refunded',
  HELD: 'Held',
};

export const txnStatusLabel = (s: string) =>
  (TXN_STATUS_LABEL[String(s).toUpperCase()] ?? s) || 'Unknown';

export const TXN_STATUS_TONE: Record<
  string,
  'amber' | 'blue' | 'green' | 'red' | 'gray' | 'purple'
> = {
  PENDING: 'amber',
  PROCESSING: 'blue',
  SUCCESSFUL: 'green',
  SUCCESS: 'green',
  COMPLETED: 'green',
  FAILED: 'red',
  CANCELLED: 'gray',
  REVERSED: 'purple',
  REFUNDED: 'purple',
  HELD: 'amber',
};

export const txnStatusTone = (s: string) => TXN_STATUS_TONE[String(s).toUpperCase()] ?? 'gray';

export function kesMoney(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return 'KSh 0.00';
  return `KSh ${Math.abs(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export class WalletApiError extends Error {
  readonly backendUnavailable: boolean;

  constructor(message: string, backendUnavailable = false) {
    super(message);

    this.name = 'WalletApiError';
    this.backendUnavailable = backendUnavailable;

    Object.setPrototypeOf(this, WalletApiError.prototype);
  }
}
