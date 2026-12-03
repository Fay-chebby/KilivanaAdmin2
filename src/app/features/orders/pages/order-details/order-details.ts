import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, firstValueFrom } from 'rxjs';

import { CurrencyKshPipe } from '../../../../shared/pipes/currency-kes-pipe';

import { OrderItemsTable } from '../../components/order-items-table/order-items-table';
import { OrderPipeline } from '../../components/order-pipeline/order-pipeline';
import { OrderTimeline } from '../../components/order-timeline/order-timeline';
import {
  AssignDriverDialog,
  DriverJobSelection,
} from '../../components/assign-driver-dialog/assign-driver-dialog';
import { DeliveryService } from '../../../logistics/services/delivery.service';

import {
  Order,
  OrderItem,
  OrderPipelineStep,
  OrderStatus,
  OrderBuyer,
  OrderSeller,
  OrderDriver,
  PaymentStatus,
  ORDER_STATUS_META,
  PAYMENT_META,
} from '../../models/order.model';
import { LogisticsJob } from '../../../logistics/models/delivery.model';

import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-order-details',
  imports: [
    RouterLink,
    DecimalPipe,
    CurrencyKshPipe,
    OrderItemsTable,
    OrderPipeline,
    OrderTimeline,
    AssignDriverDialog,
  ],
  templateUrl: './order-details.html',
  styleUrl: './order-details.scss',
})
export class OrderDetails {
  private readonly service = inject(OrderService);
  private readonly deliveryService = inject(DeliveryService);
  private readonly route = inject(ActivatedRoute);

  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));

  /* -----------------------------
     Order state
  ----------------------------- */

  protected readonly order = signal<Order | null>(null);

  protected readonly loading = signal(true);

  protected readonly updatingStatus = signal(false);

  protected readonly error = signal<string | null>(null);

  protected readonly actionMessage = signal<string | null>(null);

  protected readonly meta = ORDER_STATUS_META;

  protected readonly pay = PAYMENT_META;

  /* -----------------------------
     Driver assignment state
  ----------------------------- */

  protected readonly assigningDriver = signal(false);

  protected readonly loadingJobs = signal(false);

  protected readonly showAssignDriver = signal(false);
  protected readonly assignedJob = signal<LogisticsJob | null>(null);
  protected readonly assignedDriverId = signal<number | null>(null);
  protected readonly jobs = signal<LogisticsJob[]>([]);
  protected readonly pendingJobs = computed(() =>
    this.jobs().filter((job) => job.status.toUpperCase() === 'PENDING_ASSIGNMENT'),
  );

  protected readonly driverAssigned = () => {
    const currentOrder = this.order();
    const jobs = this.jobs();

    if (jobs.length > 0) {
      return jobs.every(
        (job) =>
          job.driverId != null &&
          !['PENDING_ASSIGNMENT', 'CANCELLED', 'FAILED'].includes(job.status.toUpperCase()),
      );
    }

    return (
      this.assignedDriverId() != null ||
      currentOrder?.driverId != null ||
      currentOrder?.delivery?.driverId != null ||
      currentOrder?.delivery?.driver != null ||
      currentOrder?.driver != null
    );
  };
  /* -----------------------------
     payment
  ----------------------------- */

  protected getPaymentMeta(status: string | null | undefined) {
    if (!status) {
      return null;
    }

    const normalizedStatus = status.toUpperCase() as PaymentStatus;

    return this.pay[normalizedStatus] ?? null;
  }
  /* -----------------------------
     Constructor
  ----------------------------- */

  constructor() {
    this.loadOrder();
  }

  /* -----------------------------
     Load order
  ----------------------------- */

  private loadOrder(): void {
    if (!this.id || Number.isNaN(this.id)) {
      this.order.set(null);
      this.error.set('Invalid order ID.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.service
      .getOrderById(this.id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.order.set(response.data);
            void this.loadOrderJobs();
          } else {
            this.order.set(null);

            this.error.set(response.message || 'Failed to load order.');
          }
        },

        error: (err) => {
          console.error('Failed to load order:', err);

          this.order.set(null);

          this.error.set(
            err?.error?.error?.details ||
              err?.error?.message ||
              'Unable to load this order from the Kilivana backend.',
          );
        },
      });
  }

  /* -----------------------------
     Buyer name
  ----------------------------- */

  protected getBuyerName(buyer?: OrderBuyer | null): string {
    if (!buyer) {
      return `Buyer #${this.order()?.buyerId ?? ''}`;
    }

    return (
      buyer.fullName ||
      [buyer.firstName, buyer.lastName].filter(Boolean).join(' ') ||
      `Buyer #${buyer.id}`
    );
  }

  /* -----------------------------
     Seller name
  ----------------------------- */

  protected getSellerName(seller?: OrderSeller | null, sellerId?: number): string {
    if (!seller) {
      return `Seller #${sellerId ?? ''}`;
    }

    return (
      seller.businessName ||
      seller.name ||
      seller.fullName ||
      [seller.firstName, seller.lastName].filter(Boolean).join(' ') ||
      `Seller #${seller.id}`
    );
  }

  /* -----------------------------
     Driver name
  ----------------------------- */

  protected getDriverName(driver?: OrderDriver | null): string {
    if (!driver) {
      return 'No driver assigned';
    }

    return (
      driver.fullName ||
      driver.name ||
      [driver.firstName, driver.lastName].filter(Boolean).join(' ') ||
      `Driver #${driver.id}`
    );
  }

  /* -----------------------------
     Order item seller
  ----------------------------- */

  protected getItemSellerName(item: OrderItem): string {
    return this.getSellerName(item.seller, item.sellerId);
  }

  /* -----------------------------
     Update order status
  ----------------------------- */

  protected updateOrderStatus(nextStatus: OrderPipelineStep): void {
    const currentOrder = this.order();

    if (!currentOrder || this.updatingStatus() || currentOrder.status === nextStatus) {
      return;
    }

    if (nextStatus === 'DELIVERED') {
      this.error.set('A delivery can only be completed by filing proof of delivery.');
      return;
    }

    if (nextStatus === 'PICKED_UP') {
      void this.confirmPickup(currentOrder);
      return;
    }

    // A driver must be assigned before delivery begins.
    if (nextStatus === 'IN_TRANSIT' && !this.driverAssigned()) {
      this.error.set('Assign a driver before moving this order into transit.');
      return;
    }

    this.updatingStatus.set(true);
    this.error.set(null);
    this.actionMessage.set(null);

    const request$ = this.service.updateOrderStatus(this.id, nextStatus);

    request$.pipe(finalize(() => this.updatingStatus.set(false))).subscribe({
      next: (response) => {
        if (!response.success) {
          this.error.set(response.message || 'Could not update the order status.');
          return;
        }

        this.actionMessage.set('Order status updated successfully.');

        this.loadOrder();
        this.service.refresh();
      },

      error: (err) => {
        console.error('Failed to update order status:', err);

        this.error.set(
          err?.error?.error?.details ||
            err?.error?.message ||
            'Failed to update the order. Please try again.',
        );
      },
    });
  }

  private async confirmPickup(currentOrder: Order): Promise<void> {
    if (currentOrder.logisticsJobId == null) {
      this.error.set('Cannot confirm pickup because this order has no logistics job.');
      return;
    }

    this.updatingStatus.set(true);
    this.error.set(null);
    this.actionMessage.set(null);

    try {
      const result = await this.deliveryService.confirmPickup(
        String(currentOrder.logisticsJobId),
      );

      if (!result.ok) {
        this.error.set(result.message);
        return;
      }

      this.actionMessage.set(result.message);
      this.loadOrder();
      this.service.refresh();
    } catch (error) {
      console.error('Failed to confirm pickup:', error);
      this.error.set(
        error instanceof Error ? error.message : 'Failed to confirm pickup. Please try again.',
      );
    } finally {
      this.updatingStatus.set(false);
    }
  }

  /* -----------------------------
     Refresh order
  ----------------------------- */

  protected refresh(): void {
    this.actionMessage.set(null);
    this.loadOrder();
  }

  /* -----------------------------
     Open driver dialog
  ----------------------------- */

  protected async openAssignDriver(): Promise<void> {
    this.error.set(null);
    this.loadingJobs.set(true);

    try {
      const jobs = await this.deliveryService.getJobsForOrder(this.id);
      this.setJobs(jobs);

      this.showAssignDriver.set(true);
    } catch (error) {
      console.error('Failed to load order delivery jobs:', error);
      this.error.set(
        error instanceof Error ? error.message : 'Unable to load delivery jobs for this order.',
      );
    } finally {
      this.loadingJobs.set(false);
    }
  }

  /* -----------------------------
     Close driver dialog
  ----------------------------- */

  protected closeAssignDriver(): void {
    this.showAssignDriver.set(false);
  }

  /* -----------------------------
     Assign driver
  ----------------------------- */

  protected async handleDriverAssignment(selection: DriverJobSelection): Promise<void> {
    const numericDriverId = Number(selection.driverId);

    if (!Number.isInteger(numericDriverId) || numericDriverId <= 0) {
      this.error.set('Please select a valid driver.');
      return;
    }

    const job = selection.jobId == null
      ? undefined
      : this.pendingJobs().find((candidate) => candidate.id === selection.jobId);

    if (selection.jobId != null && !job) {
      this.error.set('The selected delivery job is no longer pending. Refresh and try again.');
      return;
    }

    if (this.assigningDriver()) {
      return;
    }

    this.assigningDriver.set(true);
    this.error.set(null);
    this.actionMessage.set(null);

    try {
      if (job) {
        const result = await this.deliveryService.assign(String(job.id), numericDriverId);

        if (!result.ok) {
          this.error.set(result.message);
          return;
        }

        this.actionMessage.set(result.message);
      } else {
        const response = await firstValueFrom(this.service.assignDriver(this.id, numericDriverId));

        if (!response.success) {
          this.error.set(response.message || 'The driver could not be assigned.');
          return;
        }

        this.actionMessage.set(response.message || 'Driver assigned successfully.');
      }

      this.assignedDriverId.set(numericDriverId);
      this.showAssignDriver.set(false);

      await this.loadOrderJobs();
      this.loadOrder();
      this.service.refresh();
    } catch (error) {
      console.error('Delivery job driver assignment failed:', error);
      this.error.set(
        error instanceof Error ? error.message : 'Unable to assign the driver. Please try again.',
      );
    } finally {
      this.assigningDriver.set(false);
    }
  }

  private async loadOrderJobs(): Promise<void> {
    try {
      this.setJobs(await this.deliveryService.getJobsForOrder(this.id));
    } catch (error) {
      console.error('Failed to refresh order delivery jobs:', error);
    }
  }

  private setJobs(jobs: LogisticsJob[]): void {
    this.jobs.set(jobs);
    const assigned = jobs.find((job) => job.driverId != null);
    this.assignedJob.set(assigned ?? null);
    this.assignedDriverId.set(assigned?.driverId ?? null);
  }
  ///calculate distance
  /**
   * Calculate the distance between two GPS coordinates in kilometres.
   */
  protected calculateDistance(
    pickupLatitude?: number | null,
    pickupLongitude?: number | null,
    deliveryLatitude?: number | null,
    deliveryLongitude?: number | null,
  ): number | null {
    if (
      pickupLatitude == null ||
      pickupLongitude == null ||
      deliveryLatitude == null ||
      deliveryLongitude == null
    ) {
      return null;
    }

    const toRadians = (degrees: number): number => {
      return degrees * (Math.PI / 180);
    };

    const earthRadiusKm = 6371;

    const latitudeDifference = toRadians(deliveryLatitude - pickupLatitude);
    const longitudeDifference = toRadians(deliveryLongitude - pickupLongitude);

    const a =
      Math.sin(latitudeDifference / 2) ** 2 +
      Math.cos(toRadians(pickupLatitude)) *
        Math.cos(toRadians(deliveryLatitude)) *
        Math.sin(longitudeDifference / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadiusKm * c;
  }
}
