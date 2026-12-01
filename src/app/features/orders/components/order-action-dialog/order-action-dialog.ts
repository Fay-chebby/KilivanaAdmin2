import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CurrencyKshPipe } from '../../../../shared/pipes/currency-kes-pipe';
import { PlatformFeeService } from '../../../settings/services/platform-fee.service';
import { Order, PaymentMethod, subtotal } from '../../models/order.model';

export type ActionKind =
  | 'payment'
  | 'cancel'
  | 'dispute'
  | 'resolve_buyer'
  | 'resolve_farmer'
  | 'release';

export interface ActionResult {
  reason: string;
  method: PaymentMethod;
  reference: string;
}

@Component({
  selector: 'app-order-action-dialog',
  imports: [CurrencyKshPipe],
  templateUrl: './order-action-dialog.html',
  styleUrl: './order-action-dialog.scss',
})
export class OrderActionDialog {
  readonly kind = input.required<ActionKind>();
  readonly order = input.required<Order>();

  readonly confirmed = output<ActionResult>();
  readonly cancelled = output<void>();

  protected readonly platformFees = inject(PlatformFeeService);
  protected readonly reason = signal('');
  protected readonly method = signal<PaymentMethod>('mpesa');
  protected readonly reference = signal('');
  protected readonly touched = signal(false);

  protected readonly total = computed(() => subtotal(this.order()));

  protected readonly payout = computed(() => {
    const fee = this.platformFees.calculate(this.total());
    return fee === null ? null : this.total() - fee;
  });

  protected readonly payoutUnavailable = computed(
    () =>
      (this.kind() === 'resolve_farmer' || this.kind() === 'release') &&
      this.payout() === null,
  );

  protected readonly cfg = computed(
    () =>
      ({
        payment: {
          title: 'Record payment',
          label: 'Record payment',
          danger: false,
          fields: 'payment',
        },
        cancel: {
          title: 'Cancel this order?',
          label: 'Cancel order',
          danger: true,
          fields: 'reason',
        },
        dispute: {
          title: 'Raise a dispute?',
          label: 'Raise dispute',
          danger: true,
          fields: 'reason',
        },
        resolve_buyer: {
          title: "Resolve in the buyer's favour?",
          label: 'Refund the buyer',
          danger: true,
          fields: 'reason',
        },
        resolve_farmer: {
          title: "Resolve in the farmer's favour?",
          label: 'Pay the farmer',
          danger: false,
          fields: 'reason',
        },
        release: {
          title: 'Release payment to the farmer?',
          label: 'Release payment',
          danger: false,
          fields: 'none',
        },
      })[this.kind()],
  );

  protected readonly refOk = computed(() => {
    const r = this.reference().trim().toUpperCase();

    return this.method() === 'mpesa' ? /^[A-Z0-9]{10}$/.test(r) : r.length >= 4;
  });

  protected readonly reasonOk = computed(() => this.reason().trim().length >= 5);

  constructor() {
    void this.platformFees.load();
  }

  protected submit(): void {
    this.touched.set(true);

    const fields = this.cfg().fields;

    if (
      this.payoutUnavailable() ||
      (fields === 'payment' && !this.refOk()) ||
      (fields === 'reason' && !this.reasonOk())
    ) {
      return;
    }

    this.confirmed.emit({
      reason: this.reason().trim(),
      method: this.method(),
      reference: this.reference().trim().toUpperCase(),
    });
  }
}
