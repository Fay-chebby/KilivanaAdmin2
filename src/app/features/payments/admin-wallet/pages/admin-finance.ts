import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  AdminWalletOverview,
  Page,
  ReconciliationSummary,
  fmtDateTime,
} from '../../wallets/models/wallet.model';
import {
  EMPTY_FILTER,
  DateRangeKey,
  WalletFilter,
  resolveRange,
} from '../../wallets/models/Wallet filter.model';
import { SellerWallet } from '../../wallets/models/seller-wallet.model';
import { WalletTransaction, statusLabel, statusTone, typeLabel } from '../../wallets/models/wallet-transaction.model';
import { EXPECTED_ACCOUNTS, FinancialAccount } from '../../wallets/models/finance-account.model';
import {
  PendingSettlement,
  WalletSettingsRequest,
  Withdrawal,
  kesMoney,
  withdrawalStatusLabel,
  withdrawalStatusTone,
} from '../../wallets/models/wallet-models';
import { AdminWalletService } from '../../wallets/services/wallet.service';

type FinanceScreen =
  | 'overview'
  | 'wallet-management'
  | 'settlements'
  | 'transport'
  | 'withdrawals'
  | 'transactions'
  | 'reconciliation'
  | 'settings';

const EMPTY_SETTINGS: WalletSettingsRequest = {
  platformFeeType: 'PERCENT',
  platformFeeValue: 0,
  platformFeePayer: 'SELLER',
  defaultTransportFee: 0,
  transportFeeType: 'FLAT',
  minTransportFee: 0,
  maxTransportFee: 0,
  transportFeeRecipient: 'DRIVER',
  inspectionFee: 0,
  payoutDelayDays: 0,
  minWithdrawal: 0,
  maxWithdrawal: 0,
  notificationPreferences: {},
};

function emptyPage<T>(): Page<T> {
  return { content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 };
}

@Component({
  selector: 'app-admin-finance',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './admin-finance.html',
  styleUrl: './admin-finance.scss',
})
export class AdminFinancePage implements OnDestroy {
  private readonly api = inject(AdminWalletService);
  private readonly route = inject(ActivatedRoute);
  private readonly routeSubscription: Subscription;
  private requestId = 0;

  readonly screen = signal<FinanceScreen>('overview');
  readonly walletType = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly reconciling = signal(false);
  readonly settingsLoaded = signal(false);
  readonly confirmSettings = signal(false);
  readonly error = signal<string | null>(null);
  readonly saveMessage = signal<string | null>(null);
  readonly overview = signal<AdminWalletOverview | null>(null);
  readonly overviewAccounts = signal<FinancialAccount[]>([]);
  readonly overviewPeriod = signal<ReconciliationSummary | null>(null);
  readonly wallets = signal<Page<SellerWallet>>(emptyPage());
  readonly settlements = signal<Page<PendingSettlement>>(emptyPage());
  readonly withdrawals = signal<Page<Withdrawal>>(emptyPage());
  readonly payoutActionId = signal<string | null>(null);
  readonly rejectingPayoutId = signal<string | null>(null);
  readonly transactions = signal<Page<WalletTransaction>>(emptyPage());
  readonly reconciliation = signal<ReconciliationSummary | null>(null);
  settings: WalletSettingsRequest = { ...EMPTY_SETTINGS };

  query = '';
  payoutStatus = '';
  rejectionReason = '';
  period: DateRangeKey = '30d';
  page = 0;

  readonly money = kesMoney;
  readonly date = fmtDateTime;
  readonly txnLabel = statusLabel;
  readonly txnTone = statusTone;
  readonly transactionType = typeLabel;
  readonly withdrawalLabel = withdrawalStatusLabel;
  readonly withdrawalTone = withdrawalStatusTone;

  constructor() {
    this.routeSubscription = this.route.data.subscribe((data) => {
      const nextScreen = (data['screen'] as FinanceScreen | undefined) ?? 'overview';
      const nextWalletType = (data['walletType'] as string | undefined) ?? '';
      if (nextScreen !== this.screen() || nextWalletType !== this.walletType()) {
        this.clearScreenData(nextScreen);
      }
      this.screen.set(nextScreen);
      this.walletType.set(nextWalletType);
      this.page = 0;
      this.query = '';
      this.payoutStatus = '';
      this.rejectingPayoutId.set(null);
      this.rejectionReason = '';
      void this.load();
    });
  }

  ngOnDestroy(): void {
    this.routeSubscription.unsubscribe();
  }

  private clearScreenData(screen: FinanceScreen): void {
    switch (screen) {
      case 'overview':
        this.overview.set(null);
        this.overviewAccounts.set([]);
        this.overviewPeriod.set(null);
        break;
      case 'wallet-management':
      case 'transport':
        this.wallets.set(emptyPage());
        break;
      case 'settlements':
        this.settlements.set(emptyPage());
        break;
      case 'withdrawals':
        this.withdrawals.set(emptyPage());
        break;
      case 'transactions':
        this.transactions.set(emptyPage());
        break;
      case 'reconciliation':
        this.reconciliation.set(null);
        break;
      case 'settings':
        this.settings = { ...EMPTY_SETTINGS };
        this.settingsLoaded.set(false);
        break;
    }
  }

  async load(): Promise<void> {
    const requestId = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);
    this.saveMessage.set(null);
    if (this.screen() === 'settings') this.settingsLoaded.set(false);

    try {
      switch (this.screen()) {
        case 'overview':
          await this.loadOverview(requestId);
          break;
        case 'wallet-management': {
          const filter = this.filters();
          const result = this.walletType() === 'FARMER'
            ? await this.api.farmerWallets(filter)
            : this.walletType() === 'SUPPLIER'
              ? await this.api.supplierWallets(filter)
              : await this.api.sellerWallets(filter);
          if (requestId !== this.requestId) return;
          this.wallets.set(result ?? emptyPage());
          break;
        }
        case 'settlements': {
          const result = await this.api.settlements(this.filters());
          if (requestId !== this.requestId) return;
          this.settlements.set(result ?? emptyPage());
          break;
        }
        case 'transport': {
          const result = await this.api.transportWallets(this.filters());
          if (requestId !== this.requestId) return;
          this.wallets.set(result ?? emptyPage());
          break;
        }
        case 'withdrawals': {
          const result = await this.api.adminWithdrawals(this.filters());
          if (requestId !== this.requestId) return;
          this.withdrawals.set(result ?? emptyPage());
          break;
        }
        case 'transactions': {
          const result = await this.api.transactions(this.filters());
          if (requestId !== this.requestId) return;
          this.transactions.set(result ?? emptyPage());
          break;
        }
        case 'reconciliation': {
          const result = await this.api.reconciliation(resolveRange(this.period));
          if (requestId !== this.requestId) return;
          this.reconciliation.set(result ?? null);
          break;
        }
        case 'settings': {
          const result = await this.api.walletSettings();
          if (requestId !== this.requestId) return;
          this.settings = result ?? { ...EMPTY_SETTINGS };
          this.settingsLoaded.set(true);
          break;
        }
      }
    } catch (e) {
      if (requestId === this.requestId) {
        this.error.set(e instanceof Error ? e.message : 'Unable to load financial data.');
      }
    } finally {
      if (requestId === this.requestId) this.loading.set(false);
    }
  }

  private async loadOverview(requestId: number): Promise<void> {
    const range = resolveRange(this.period);
    const [result, accounts, period] = await Promise.all([
      this.api.overview(range),
      this.api.accounts(),
      this.api.reconciliation(range),
    ]);
    if (requestId !== this.requestId || this.screen() !== 'overview') return;
    this.overview.set(result ?? null);
    this.overviewAccounts.set(accounts ?? []);
    this.overviewPeriod.set(period ?? null);
  }

  accountPurpose(account: FinancialAccount): string {
    if (account.description) return account.description;

    const accountName = account.accountName.toLowerCase();
    return (
      EXPECTED_ACCOUNTS.find((expected) => accountName.includes(expected.name.toLowerCase()))
        ?.purpose ?? account.accountType.replaceAll('_', ' ').toLowerCase()
    );
  }

  accountBalanceWidth(balance: number): number {
    const largestBalance = Math.max(
      0,
      ...this.overviewAccounts().map((account) => Math.abs(account.balance)),
    );
    return largestBalance === 0 ? 0 : (Math.abs(balance) / largestBalance) * 100;
  }

  filters(): Partial<WalletFilter> {
    const range = resolveRange(this.period);
    return {
      ...EMPTY_FILTER,
      q: this.query.trim(),
      status: this.screen() === 'withdrawals' ? this.payoutStatus : '',
      page: this.page,
      size: 20,
      from: range?.from ?? '',
      to: range?.to ?? '',
    };
  }

  search(): void {
    this.page = 0;
    void this.load();
  }

  setPeriod(value: string): void {
    this.period = value as DateRangeKey;
    this.page = 0;
    void this.load();
  }

  changePage(page: number): void {
    this.page = page;
    void this.load();
  }

  withdrawalCount(status: string): number {
    return this.withdrawals().content.filter(
      (item) =>
        String(item.status).toUpperCase() === status ||
        (status === 'PAID' && String(item.status).toUpperCase() === 'COMPLETED'),
    ).length;
  }

  startRejectingPayout(id: string): void {
    this.rejectingPayoutId.set(id);
    this.rejectionReason = '';
  }

  cancelRejectingPayout(): void {
    this.rejectingPayoutId.set(null);
    this.rejectionReason = '';
  }

  approvePayout(id: string): Promise<void> {
    return this.performPayoutAction(id, () => this.api.approveWithdrawal(id, {}));
  }

  async rejectPayout(id: string): Promise<void> {
    const reason = this.rejectionReason.trim();
    if (!reason) {
      this.error.set('Enter a reason before rejecting this payout.');
      return;
    }
    await this.performPayoutAction(id, () =>
      this.api.rejectWithdrawal(id, { notes: reason }),
    );
  }

  initiatePayout(id: string): Promise<void> {
    return this.performPayoutAction(id, () => this.api.processWithdrawal(id, {}));
  }

  private async performPayoutAction(id: string, action: () => Promise<Withdrawal>): Promise<void> {
    this.payoutActionId.set(id);
    this.error.set(null);
    try {
      await action();
      this.rejectingPayoutId.set(null);
      this.rejectionReason = '';
      await this.load();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Unable to update the payout.');
    } finally {
      this.payoutActionId.set(null);
    }
  }

  walletStatusTone(status: string): string {
    const value = String(status).toUpperCase();
    if (value === 'ACTIVE') return 'green';
    if (value === 'ON_HOLD' || value === 'HELD') return 'amber';
    if (value === 'SUSPENDED' || value === 'DISABLED') return 'red';
    return this.txnTone(status);
  }

  walletTotal(field: 'totalEarned' | 'pendingBalance' | 'availableBalance' | 'totalPaidOut'): number {
    return this.wallets().content.reduce((total, wallet) => total + (wallet[field] ?? 0), 0);
  }

  async exportTransactions(): Promise<void> {
    this.error.set(null);
    try {
      await this.api.exportCsv('transactions', this.filters());
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Unable to export transactions.');
    }
  }

  async runReconciliation(): Promise<void> {
    const range = resolveRange(this.period);
    if (!range || this.reconciling()) return;

    this.reconciling.set(true);
    this.error.set(null);
    try {
      await this.api.runReconciliation(range);
      this.reconciliation.set(await this.api.reconciliation(range));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Unable to run reconciliation.');
    } finally {
      this.reconciling.set(false);
    }
  }

  async saveSettings(): Promise<void> {
    this.confirmSettings.set(false);
    this.saving.set(true);
    this.error.set(null);
    this.saveMessage.set(null);
    try {
      const saved = await this.api.saveWalletSettings(this.settings);
      this.settings = saved ?? this.settings;
      this.settingsLoaded.set(true);
      this.saveMessage.set('Financial settings saved.');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Unable to save financial settings.');
    } finally {
      this.saving.set(false);
    }
  }

  openSettingsConfirmation(): void {
    if (this.settingsLoaded() && !this.saving()) this.confirmSettings.set(true);
  }

  cancelSettingsConfirmation(): void {
    this.confirmSettings.set(false);
  }

  get title(): string {
    switch (this.screen()) {
      case 'overview': return 'Financial overview';
      case 'wallet-management': return 'Wallet management';
      case 'settlements': return 'Pending settlements';
      case 'transport': return 'Transport finance';
      case 'withdrawals': return 'Withdrawal management';
      case 'transactions': return 'All wallet transactions';
      case 'reconciliation': return 'Financial reconciliation';
      case 'settings': return 'Platform fee settings';
    }
  }

  get subtitle(): string {
    switch (this.screen()) {
      case 'overview': return 'Marketplace money movement and settlement health';
      case 'wallet-management': return 'Review wallet balances, earnings and account health';
      case 'settlements': return 'Track paid orders awaiting validated delivery and allocation';
      case 'transport': return 'Review transport wallet balances and payouts';
      case 'withdrawals': return 'Review and process wallet payout requests';
      case 'transactions': return 'Central ledger across every marketplace wallet';
      case 'reconciliation': return 'Compare provider records with the Kilivana financial ledger';
      case 'settings': return 'Configure marketplace financial rules and payout controls';
    }
  }

  updateSetting<K extends keyof WalletSettingsRequest>(
    key: K,
    value: WalletSettingsRequest[K],
  ): void {
    this.settings = { ...this.settings, [key]: value };
  }
}
