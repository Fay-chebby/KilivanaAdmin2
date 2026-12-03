import { Component, computed, input, output } from '@angular/core';
import { OrderPipelineStep, OrderStatus, PIPELINE } from '../../models/order.model';

const DELIVERY_STAGE_LABELS: Partial<Record<OrderPipelineStep, string>> = {
  CONFIRMED: 'ACCEPTED',
  COMPLETED: 'COMPLETE',
};

const DELIVERY_STEP: Record<string, OrderPipelineStep> = {
  PENDING_ASSIGNMENT: 'PLACED',
  ASSIGNED: 'PLACED',
  ACCEPTED: 'CONFIRMED',
  EN_ROUTE_TO_PICKUP: 'CONFIRMED',
  ARRIVED_AT_PICKUP: 'CONFIRMED',
  PICKED_UP: 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  ARRIVED_AT_DESTINATION: 'IN_TRANSIT',
  DELIVERED: 'DELIVERED',
};

@Component({
  selector: 'app-order-pipeline',
  templateUrl: './order-pipeline.html',
  styleUrl: './order-pipeline.scss',
})
export class OrderPipeline {
  // Inputs
  readonly status = input.required<OrderStatus>();
  readonly busy = input(false);
  readonly driverAssigned = input(false);
  readonly deliveryStatus = input<string | null>(null);

  // Outputs
  readonly statusChange = output<OrderPipelineStep>();
  readonly assignDriverRequested = output<void>();

  // Order pipeline steps
  protected readonly steps = PIPELINE;
  protected readonly stepLabel = (step: OrderPipelineStep): string => {
    return (DELIVERY_STAGE_LABELS[step] ?? step).replaceAll('_', ' ');
  };

  // Current order status index
  protected readonly currentIndex = computed(() => {
    const orderStatus = String(this.status()).trim().toUpperCase();

    if (orderStatus === 'COMPLETED') {
      return this.steps.indexOf('COMPLETED');
    }

    const deliveryStatus = String(this.deliveryStatus() ?? '')
      .trim()
      .toUpperCase();
    const deliveryStep = DELIVERY_STEP[deliveryStatus];

    if (deliveryStep) {
      return this.steps.indexOf(deliveryStep);
    }

    const normalizedStatus = orderStatus === 'PROCESSING' ? 'PICKED_UP' : orderStatus;

    return this.steps.indexOf(normalizedStatus as OrderPipelineStep);
  });
  // Check whether order is cancelled
  protected readonly isCancelled = computed(() => this.status() === 'CANCELLED');

  // Check whether order is disputed
  protected readonly isDisputed = computed(() => this.status() === 'DISPUTED');

  // Check whether a status can be selected
  protected canSelectStatus(step: OrderPipelineStep): boolean {
    // Prevent changes while processing
    if (this.busy()) {
      return false;
    }

    // Delivery completion is set by the accepted proof of delivery.
    if (step === 'DELIVERED') {
      return false;
    }

    // A driver must be assigned before pickup or transit.
    if ((step === 'PICKED_UP' || step === 'IN_TRANSIT') && !this.driverAssigned()) {
      return false;
    }

    // Only allow the next sequential status
    const targetIndex = this.steps.indexOf(step);

    return targetIndex === this.currentIndex() + 1;
  }

  // Change order status
  protected changeStatus(step: OrderPipelineStep): void {
    if (this.canSelectStatus(step)) {
      this.statusChange.emit(step);
    }
  }

  // Request driver assignment
  protected requestDriverAssignment(): void {
    if (this.busy() || this.driverAssigned()) {
      return;
    }

    this.assignDriverRequested.emit();
  }
}
