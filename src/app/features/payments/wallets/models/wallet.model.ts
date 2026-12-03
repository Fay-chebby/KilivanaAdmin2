export type MetricKey =
  | 'grossOrderVolume'
  | 'platformRevenue'
  | 'sellerPayables'
  | 'settledFunds'
  | 'pendingPayouts'
  | 'openRefunds'
  | 'totalCollections'
  | 'totalPayouts'
  | 'totalRefunds';

export interface AdminWalletOverview {
  grossOrderVolume: number;
  platformRevenue: number;
  sellerPayables: number;
  settledFunds: number;
  pendingPayouts: number;
  openRefunds: number;
  totalCollections: number;
  totalPayouts: number;
  totalRefunds: number;
  comparison?: Partial<Record<MetricKey, number>>;
}

export interface AdminWalletBreakdown {
  totalSuccessfulPayments: number;
  fundsAwaitingSettlement: number;
  settledFunds: number;
  sellerPayableBalances: number;
  fundsReservedForPayouts: number;
  refundLiabilities: number;
  platformCommissionEarned: number;
  paymentProcessingExpenses: number;
  netPlatformRevenue: number;
}

export interface WalletChartPoint {
  date: string; // ISO date
  revenue: number;
  paymentVolume: number;
  payouts: number;
  refunds: number;
  inflows: number;
  outflows: number;
}
export type ChartSeries =
  | 'revenue'
  | 'paymentVolume'
  | 'payouts'
  | 'refunds'
  | 'inflows'
  | 'outflows';
export const CHART_SERIES: { key: ChartSeries; label: string; header: string }[] = [
  { key: 'revenue', label: 'Platform revenue', header: 'Revenue' },
  { key: 'paymentVolume', label: 'Buyer payments', header: 'Payments' },
  { key: 'payouts', label: 'Seller payouts', header: 'Payouts' },
  { key: 'refunds', label: 'Refunds', header: 'Refunds' },
  { key: 'inflows', label: 'Inflows', header: 'Inflows' },
  { key: 'outflows', label: 'Outflows', header: 'Outflows' },
];

export interface ReconciliationSummary {
  period: { from: string; to: string };
  totalCollections: number;
  totalPayouts: number;
  totalRefunds: number;
  pendingPayouts: number;
  platformRevenue: number;
  discrepancies: number;
}

export interface JournalEntry {
  id: number | string;
  uuid?: string;
  reference: string;
  entryDate: string;
  description?: string | null;
  sourceType?: string | null;
  sourceId?: number | null;
  createdBy?: number | null;
  posted: boolean;
  postedAt?: string | null;
  reversalOf?: number | null;
  createdAt: string;
  lines: {
    id: number | string;
    accountId?: number | null;
    accountType?: string | null;
    sellerId?: number | null;
    debitAmount: number;
    creditAmount: number;
    description?: string | null;
  }[];
}

/** Spring Data page. */
export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number; // zero based
  size: number;
}

/** Wallet money is shown to the cent, as KSh 125,000.00. */
export function kesExact(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return `${n < 0 ? '-' : ''}KSh ${Math.abs(n).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** One date style everywhere: 26 Nov 2026, 11:29 */
export function fmtDateTime(iso?: string | null): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not available';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Never print "ORD-null" or an empty reference. */
export const refOrNA = (v?: string | null) =>
  v && v.trim() && !/null|undefined/i.test(v) ? v : 'Not available';

export class WalletApiError extends Error {
  constructor(
    message: string,
    readonly notAvailable = false,
  ) {
    super(message);
  }
}
