
import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

import { SettingsService } from '../../services/settings.service';
import {
  AuditRow,
  PlatformSettingRequest,
} from '../../models/settings.model';

@Component({
  selector: 'app-notification-settings',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './notification-settings.html',
  styleUrl: './notification-settings.scss',
})
export class NotificationSettings implements OnInit {
  private readonly service = inject(SettingsService);

  platformFeeValue = signal('');
  platformFeeType = signal<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  payoutDelay = signal(0);

  saving = signal(false);
  settingsLoading = signal(true);
  settingsLoaded = signal(false);
  settingsError = signal<string | null>(null);
  success = signal<string | null>(null);

  // Keys must match the backend NotificationEvent enum.
  toggles = signal([
    {
      key: 'NEW_FARMER_REGISTRATION',
      label: 'New farmer registration',
      on: true,
    },
    {
      key: 'KYC_SUBMITTED',
      label: 'KYC submitted',
      on: true,
    },
    {
      key: 'DISPUTE_OPENED',
      label: 'Dispute opened',
      on: true,
    },
    {
      key: 'ORDER_PLACED',
      label: 'Order placed',
      on: false,
    },
    {
      key: 'PAYOUT_PROCESSED',
      label: 'Payout processed',
      on: true,
    },
  ]);

  audit = signal<AuditRow[]>([]);
  page = signal(0);
  totalPages = signal(1);
  loading = signal(true);
  error = signal<string | null>(null);

  ngOnInit(): void {
    this.loadSettings();
    this.loadAudit();
  }

  // GET saved platform settings
  loadSettings(): void {
    this.settingsLoading.set(true);
    this.settingsError.set(null);

    this.service.getSettings().subscribe({
      next: (settings) => {
        this.platformFeeValue.set(String(settings.platformFeeValue));
        this.platformFeeType.set(settings.platformFeeType);
        this.payoutDelay.set(settings.payoutDelayDays);

        const preferences = settings.notificationPreferences ?? {};

        this.toggles.update((list) =>
          list.map((toggle) => ({
            ...toggle,
            on: preferences[toggle.key] ?? toggle.on,
          })),
        );

        this.settingsLoaded.set(true);
        this.settingsLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load platform settings:', err);
        this.settingsError.set(
          err?.error?.error?.details ??
            err?.error?.message ??
            err?.message ??
            'Failed to load platform settings.',
        );
        this.settingsLoaded.set(false);
        this.settingsLoading.set(false);
      },
    });
  }

  // GET audit history
  loadAudit(page = 0): void {
    this.loading.set(true);
    this.error.set(null);

    this.service.getAuditLog(page).subscribe({
      next: (res) => {
        this.audit.set(res.rows);
        this.page.set(page);
        this.totalPages.set(res.totalPages);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load audit log:', err);
        this.error.set('Failed to load audit log.');
        this.loading.set(false);
      },
    });
  }

  // Toggle a notification preference
  toggle(key: string): void {
    this.success.set(null);

    this.toggles.update((list) =>
      list.map((toggle) =>
        toggle.key === key
          ? { ...toggle, on: !toggle.on }
          : toggle,
      ),
    );
  }

  setPlatformFeeValue(e: Event): void {
    this.platformFeeValue.set((e.target as HTMLInputElement).value);
    this.success.set(null);
  }

  setPlatformFeeType(e: Event): void {
    const type = (e.target as HTMLSelectElement).value;
    if (type === 'PERCENTAGE' || type === 'FIXED') {
      this.platformFeeType.set(type);
    }
    this.success.set(null);
  }

  // PUT updated settings
  save(): void {
    if (this.saving() || !this.settingsLoaded()) return;

    const platformFeeValue = Number(this.platformFeeValue());
    const payoutDelayDays = this.payoutDelay();

    if (
      !Number.isFinite(platformFeeValue) ||
      platformFeeValue < 0 ||
      platformFeeValue > 100
    ) {
      this.settingsError.set(
        this.platformFeeType() === 'PERCENTAGE'
          ? 'Platform fee must be between 0 and 100%.'
          : 'Fixed platform fee must be between 0 and 100 KSh.',
      );
      return;
    }

    if (
      !Number.isInteger(payoutDelayDays) ||
      payoutDelayDays < 0 ||
      payoutDelayDays > 365
    ) {
      this.settingsError.set(
        'Payout delay must be between 0 and 365 days.',
      );
      return;
    }

    const notificationPreferences: Record<string, boolean> = {};

    this.toggles().forEach((toggle) => {
      notificationPreferences[toggle.key] = toggle.on;
    });

    const payload: PlatformSettingRequest = {
      platformFeeValue,
      platformFeeType: this.platformFeeType(),
      payoutDelayDays,
      notificationPreferences,
    };

    this.saving.set(true);
    this.settingsError.set(null);
    this.success.set(null);

    this.service.updateSettings(payload).subscribe({
      next: (settings) => {
        this.platformFeeValue.set(String(settings.platformFeeValue));
        this.platformFeeType.set(settings.platformFeeType);
        this.payoutDelay.set(settings.payoutDelayDays);

        const preferences = settings.notificationPreferences ?? {};

        this.toggles.update((list) =>
          list.map((toggle) => ({
            ...toggle,
            on: preferences[toggle.key] ?? toggle.on,
          })),
        );

        this.saving.set(false);
        this.success.set('Settings saved successfully.');

        // Refresh audit log to show the settings change.
        this.loadAudit();
      },
      error: (err) => {
        console.error('Failed to save platform settings:', err);
        this.saving.set(false);
        this.settingsError.set(
          err?.error?.error?.details ??
            err?.error?.message ??
            err?.message ??
            'Failed to save settings. Please try again.',
        );
      },
    });
  }
}
