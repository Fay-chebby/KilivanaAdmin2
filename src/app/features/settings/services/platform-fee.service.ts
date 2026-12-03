import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE } from '../../../core/config/api.config';
import { ApiResponse } from '../../logistics/models/delivery.model';

export type PlatformFeeType = 'PERCENTAGE' | 'FIXED';

export interface PlatformFeeSettings {
  platformFeeValue: number;
  platformFeeType: PlatformFeeType;
}

export function calculatePlatformFee(amount: number, settings: PlatformFeeSettings): number {
  const fee =
    settings.platformFeeType === 'PERCENTAGE'
      ? (amount * settings.platformFeeValue) / 100
      : settings.platformFeeValue;

  return Math.round(fee);
}

interface BackendPlatformSettings {
  platformFeeValue: number;
  platformFeeType: string;
}

@Injectable({ providedIn: 'root' })
export class PlatformFeeService {
  private readonly http = inject(HttpClient);
  private request: Promise<void> | null = null;
  private requestId = 0;

  readonly settings = signal<PlatformFeeSettings | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly label = computed(() => {
    const settings = this.settings();

    if (!settings) {
      return null;
    }

    const value = new Intl.NumberFormat('en-KE', { maximumFractionDigits: 2 }).format(
      settings.platformFeeValue,
    );

    return settings.platformFeeType === 'PERCENTAGE' ? `${value}%` : `KSh ${value}`;
  });

  load(): Promise<void> {
    if (this.request) {
      return this.request;
    }

    this.loading.set(true);
    this.error.set(null);
    const requestId = ++this.requestId;

    this.request = firstValueFrom(
      this.http.get<ApiResponse<BackendPlatformSettings>>(`${API_BASE}/admin/settings`),
    )
      .then((response) => {
        if (requestId !== this.requestId) {
          return;
        }

        const value = Number(response.data?.platformFeeValue);
        const type = response.data?.platformFeeType?.toUpperCase();

        if (!response.success || !Number.isFinite(value) || value < 0) {
          throw new Error(
            response.error?.details || response.message || 'Invalid platform fee settings.',
          );
        }

        if (type !== 'PERCENTAGE' && type !== 'FIXED') {
          throw new Error(`Unsupported platform fee type "${type ?? ''}".`);
        }

        this.settings.set({ platformFeeValue: value, platformFeeType: type });
      })
      .catch((error: unknown) => {
        if (requestId !== this.requestId) {
          return;
        }

        this.settings.set(null);
        this.error.set(this.errorMessage(error));
      })
      .finally(() => {
        if (requestId === this.requestId) {
          this.loading.set(false);
          this.request = null;
        }
      });

    return this.request;
  }

  refresh(): Promise<void> {
    this.requestId += 1;
    this.settings.set(null);
    this.request = null;
    return this.load();
  }

  calculate(amount: number): number | null {
    const settings = this.settings();

    if (!settings || !Number.isFinite(amount)) {
      return null;
    }

    return calculatePlatformFee(amount, settings);
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as Partial<ApiResponse<unknown>> | null;
      return (
        body?.error?.details ||
        body?.message ||
        (error.status === 0
          ? 'Unable to connect to the backend to load platform fee settings.'
          : `Unable to load platform fee settings (${error.status}).`)
      );
    }

    return error instanceof Error ? error.message : 'Unable to load platform fee settings.';
  }
}
