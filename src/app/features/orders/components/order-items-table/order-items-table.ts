import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrencyKshPipe } from '../../../../shared/pipes/currency-kes-pipe';
import { PlatformFeeService } from '../../../settings/services/platform-fee.service';
import { Order, subtotal } from '../../models/order.model';

@Component({
  selector: 'app-order-items-table',
  imports: [RouterLink, CurrencyKshPipe],
  templateUrl: './order-items-table.html',
  styleUrl: './order-items-table.scss',
})
export class OrderItemsTable {
  readonly order = input.required<Order>();

  protected readonly platformFees = inject(PlatformFeeService);

  protected readonly total = computed(() => subtotal(this.order()));
  protected readonly rate = this.platformFees.label;
  protected readonly fee = computed(() => this.platformFees.calculate(this.total()));
  protected readonly payout = computed(() => {
    const fee = this.fee();
    return fee === null ? null : this.total() - fee;
  });

  constructor() {
    void this.platformFees.load();
  }

  protected num(n: number) {
    return n.toLocaleString('en-KE');
  }
}
